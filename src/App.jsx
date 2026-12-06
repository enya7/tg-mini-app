import flowerLeft from "./assets/flower_left.svg";
import flowerRight from "./assets/flower_right.svg";
import logo from "./assets/matreshka_doll.svg";
import cherry from "./assets/cherry.svg";
import bear from "./assets/teddy-bear.svg";
import scheduleIcon from "./assets/Book.svg";
import homeIcon from "./assets/home.svg";
import docIcon from "./assets/Л.svg";
import gardenIcon from "./assets/Carousel.svg";
import mainFlower from "./assets/Main_flower.svg"; 
import halloweenImg from "./assets/Halloween.svg";
import phoneIcon from "./assets/Phone.svg";
import mapPoint from "./assets/Map_point.svg"; 
import approveIcon from "./assets/approve.svg"; 
import { 
  loadState, saveState, loadProfile, saveProfile, 
  checkBooking, checkCancel, makeBookingId, 
  addDays, fromKey, toKey, formatShortDate, pruneState,
  slotStart, visitSlotStart, MIN_LEAD_HOURS, MAX_DAYS_AHEAD
} from "./bookingStore";
import { getSlotTimes, getNanniesAt } from "./scheduleData";
import { fetchFormats, formats as visitFormats, formatTimes } from "./visitFormats";

import React, { useEffect, useRef, useState } from "react";
import { ageGroups } from "./classCatalog";
import {
  IS_DEV, loadSiteContent, subscribe, loadBookings, addBooking, setBookingStatus, makeRecordId,
} from "./shared/content";
import { GOOGLE_WEBHOOK_URL } from "./googleWebhook";
import { collectAnalytics } from "./analytics";
import "./App.css";

const sections = [
  { id: "home", icon: homeIcon, label: "Главная" },
  { id: "kindergarten", icon: gardenIcon, label: "Детский сад" },
  { id: "classes", icon: scheduleIcon, label: "Занятия" },
  { id: "doctors", icon: docIcon, label: "Логопед" },
];

// ---------- Telegram и ссылки ----------
const tgApp = () => window.Telegram?.WebApp;
const inTelegram = () => !!tgApp()?.initData;
const tgUserId = () => tgApp()?.initDataUnsafe?.user?.id || "";
const tgUsername = () => {
  const u = tgApp()?.initDataUnsafe?.user;
  return u?.username ? "@" + u.username : "";
};

// Полный адрес файла из папки public (работает и на GitHub Pages, и локально)
const absUrl = (path) =>
  new URL(import.meta.env.BASE_URL + path, window.location.origin).href;


// В Telegram ссылки tel: не открываются. Вместо этого открываем в браузере
// страницу call.html с кнопкой «Позвонить». Вне Telegram работает обычный tel:.
function callAdmin(e) {
  if (inTelegram() && tgApp().openLink) {
    e.preventDefault();
    tgApp().openLink(absUrl("call.html"));
  }
}

// Политика конфиденциальности (файл public/privacy.html)
const PRIVACY_URL = "https://www.fa.ru/privacy-policy/"; // замените на свою политику
function openPrivacy(e) {
  e.preventDefault();
  const url = PRIVACY_URL;
  if (inTelegram() && tgApp().openLink) tgApp().openLink(url);
  else window.open(url, "_blank", "noopener");
}

// Отправка события в Google Таблицу: action = "book" или "cancel".
// Возвращает ответ таблицы: { status: "success" | "busy" } или { status: "network" }
async function sendToSheet(action, booking, profile) {
  if (!GOOGLE_WEBHOOK_URL || !GOOGLE_WEBHOOK_URL.startsWith("http")) {
    return { status: "success" };
  }
  const p = new URLSearchParams();
  p.append("action", action);
  p.append("id", booking.id);
  p.append("name", profile?.name || "");
  p.append("phone", profile?.phone || "");
  p.append("title", booking.title);
  p.append("date", booking.date); // 2026-11-06
  p.append("time", booking.time); // 10:30
  p.append("all_day", booking.allDay ? "1" : "");
  p.append("tg_id", String(tgUserId()));
  p.append("tg_username", tgUsername());
  p.append("consent", profile?.consentAt || "");
  if (booking.visitRevision !== undefined) p.append("visit_revision", String(booking.visitRevision));

  try {
    const res = await fetch(GOOGLE_WEBHOOK_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: p.toString(),
    });
    return await res.json();
  } catch (err) {
    console.error("Ошибка отправки", err);
    return { status: "network" };
  }
}

// Какие няни уже заняты другими людьми (список ID записей из таблицы)
async function fetchBusyIds() {
  if (!GOOGLE_WEBHOOK_URL || !GOOGLE_WEBHOOK_URL.startsWith("http")) return [];
  try {
    const res = await fetch(GOOGLE_WEBHOOK_URL + "?action=busy");
    const data = await res.json();
    return Array.isArray(data.busy) ? data.busy : [];
  } catch (err) {
    console.error("Не удалось получить занятость", err);
    return [];
  }
}

// Контент (главная, занятия, мероприятия). В dev подхватывает правки админки,
// в опубликованной сборке показывает заводской контент.
function useSiteContent() {
  const [content, setContent] = useState(loadSiteContent);
  useEffect(() => (IS_DEV ? subscribe(() => setContent(loadSiteContent())) : undefined), []);
  return content;
}

// Статусы записей из админки (только dev): id записи -> "new" | "confirmed" | "cancelled"
function useBookingStatuses() {
  const [statuses, setStatuses] = useState({});
  useEffect(() => {
    if (!IS_DEV) return undefined;
    const read = () => setStatuses(Object.fromEntries(loadBookings().map((b) => [b.id, b.status])));
    read();
    return subscribe(read);
  }, []);
  return statuses;
}

const eventDateLabel = (dateKey) => {
  const text = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long" }).format(fromKey(dateKey));
  return `${text}\n${dateKey.slice(0, 4)} года`;
};

// Мероприятие показываем, пока не закончился последний сеанс
const isUpcomingEvent = (event, now = new Date()) =>
  event.sessions.some((s) => slotStart(event.date, s.time).getTime() + 3600 * 1000 > now.getTime());

function MatryoshkaLogo() {
  return (
    <div className="logo-picture" aria-label="Матрёшка с ребёнком">
      <img className="logo-flower flower-left" src={flowerLeft} alt="Левый цветок" />
      <img className="logo-doll doll-shape" src={logo} alt="Матрёшка" />
      <img className="logo-flower flower-right" src={flowerRight} alt="Правый цветок" />
    </div>
  );
}

function SplashScreen() {
  return (
    <section className="splash-screen">

      <div className="splash-content">
        <MatryoshkaLogo />

        <p className="brand-caption">Центр детского развития</p>
        <h1 className="brand-name">«Матрёшка»</h1>
      </div>
    </section>
  );
}

function WelcomeScreen() {
  return (
    <section className="welcome-screen">

      <img className="deco deco-cherry" src={cherry} alt="Вишня" />
      <img className="deco deco-branch-top" src={flowerLeft} alt="Левый цветок" />

      <div className="welcome-content">
        <p>
          Здравствуйте!
          <br />
          Я — помощник «Матрёшки».
          <br />
          Помогу быстро найти
          <br />
          подходящий вариант для
          <br />
          Вашего ребёнка
        </p>
      </div>

      <img className="deco deco-bear" src={bear} alt="Мишка" />
      <img className="deco deco-branch-bottom" src={flowerRight} alt="Правый цветок" />
    </section>
  );
}

function Reveal({ children }) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);

useEffect(() => {
  const observer = new IntersectionObserver(
    ([entry]) => {
      if (entry.isIntersecting) {
        setVisible(true);
        observer.disconnect();
      }
    },
    { threshold: 0, rootMargin: "0px 0px 60px 0px" }
  );

  if (ref.current) observer.observe(ref.current);
  return () => observer.disconnect();
}, []);

  return (
    <div ref={ref} className={visible ? "reveal visible" : "reveal"}>
      {children}
    </div>
  );
}

function EventCard({ event, state, onBook, onCancel }) {
  const now = new Date();
  return (
    <article className="event">
      <img className="event-image" src={event.cover || halloweenImg} alt={event.name} />

      <div className="event-info">
        <h3 className="event-name">{event.name}</h3>
        <p className="event-date">{eventDateLabel(event.date)}</p>
      </div>

      {event.description && <p className="event-description">{event.description}</p>}

      <div className="event-sessions">
        {event.sessions.map((s) => {
          const record = state.list.find(
            (b) => b.kind === "event" && b.refId === event.id && b.date === event.date && b.time === s.time
          );
          const booked = Boolean(record);
          const closed = slotStart(event.date, s.time) - now < MIN_LEAD_HOURS * 3600 * 1000;
          return (
            <div className="event-session" key={s.id || s.time}>
              Начало в {s.time}
              {s.ages && <><br />для детей {s.ages}</>}
              {booked ? (
                <button className="cl-action cancel" data-analytics="event-cancel"
                  onClick={() => onCancel(record)}>Отменить</button>
              ) : closed ? (
                <button className="cl-action cancel" disabled>Запись закрыта</button>
              ) : (
                <button className="cl-action" data-analytics="event-booking"
                  onClick={() => onBook(event, s)}>Записаться</button>
              )}
            </div>
          );
        })}
      </div>
    </article>
  );
}

// Ссылка на Яндекс Карты. Можно заменить на ссылку на карточку организации
// (яндекс.ру/maps/org/...), тогда откроется именно ваш центр.
const mapUrlFor = (address) =>
  "https://yandex.ru/maps/?text=" + encodeURIComponent(address || "Одинцово, Рябиновая улица, 5к1");

// В Telegram внешние ссылки лучше открывать через его собственный метод
function openExternal(e, url) {
  const tg = window.Telegram?.WebApp;
  if (tg?.openLink) {
    e.preventDefault();
    tg.openLink(url);
  }
}

function EventsSection({ events, fullAddress, state, onBook, onCancel }) {
  const MAP_URL = mapUrlFor(fullAddress);
  const upcoming = events.filter((event) => isUpcomingEvent(event)).sort((a, b) => a.date.localeCompare(b.date));
  return (
    <section className="events-section">
      <h2 className="events-heading">Мероприятия</h2>
      <p className="events-subtitle">{upcoming.length ? "Ближайшие мероприятия" : "Ближайших мероприятий пока нет"}</p>

      {upcoming.map((event) => (
        <Reveal key={event.id}>
          <EventCard event={event} state={state} onBook={onBook} onCancel={onCancel} />
        </Reveal>
      ))}

      <Reveal>
        <div className="events-contacts">
          <a className="contact-row" data-analytics="welcome-phone" href="tel:+79936181618" onClick={callAdmin}>
            <img src={phoneIcon} alt="" />
            <span>8 (993) 618-16-18</span>
          </a>
          <a
            className="contact-row"
            href={MAP_URL}
            target="_blank"
            rel="noopener noreferrer"
            data-analytics="welcome-map"
            onClick={(e) => openExternal(e, MAP_URL)}
          >
            <img src={mapPoint} alt="" />
            <span>{fullAddress}</span>
          </a>
        </div>
      </Reveal>
    </section>
  );
}


// =================================================================
// 1. Компонент авторизации (запрашивает данные перед первой записью)
// =================================================================
function AuthModal({ onSave, onCancel }) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState("");

  const handleSave = () => {
    const digits = phone.replace(/\D/g, "");
    if (name.trim().length < 2) return setError("Введите ваше имя");
    if (digits.length < 10 || digits.length > 15)
      return setError("Введите корректный номер телефона");
    if (!agreed) return setError("Нужно согласиться с политикой конфиденциальности");

    // Просим у Telegram разрешение писать пользователю (для напоминаний в чате)
    try {
      tgApp()?.requestWriteAccess?.();
    } catch {
      /* старые версии Telegram */
    }

    onSave({
      name: name.trim(),
      phone: phone.trim(),
      consentAt: new Date().toISOString(), // когда дано согласие
    });
  };

  return (
    <div className="cl-overlay">
      <div className="cl-modal" onClick={(e) => e.stopPropagation()}>
        <button className="cl-close" data-analytics="auth-close" aria-label="Закрыть" onClick={onCancel}>
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M5 5l14 14M19 5L5 19" /></svg>
        </button>
        <h3>Давайте познакомимся</h3>
        <p className="kg-paragraph">
          Чтобы сохранить запись, укажите ваши данные для связи (один раз).
        </p>
        <input
          className="auth-input"
          placeholder="Имя и фамилия"
          value={name}
          onChange={(e) => { setName(e.target.value); setError(""); }}
        />
        <input
          className="auth-input"
          placeholder="Телефон (+7...)"
          type="tel"
          value={phone}
          onChange={(e) => { setPhone(e.target.value); setError(""); }}
        />

        <label className="auth-consent">
          <input
            type="checkbox"
            checked={agreed}
            onChange={(e) => { setAgreed(e.target.checked); setError(""); }}
          />
          <span>
            Я согласен(на) на обработку персональных данных и принимаю{" "}
            <a data-analytics="privacy" href={PRIVACY_URL} onClick={openPrivacy}>
              политику конфиденциальности
            </a>
          </span>
        </label>

        {error && <p className="auth-error">{error}</p>}

        <div className="kg-actions">
          <button
            className="kg-btn kg-btn-primary"
            onClick={handleSave}
            data-analytics="profile-save"
            disabled={!agreed}
          >
            Сохранить и записаться
          </button>
          <button className="kg-btn kg-btn-secondary" data-analytics="profile-cancel" onClick={onCancel}>
            Отмена
          </button>
        </div>
      </div>
    </div>
  );
}


// =================================================================
// Универсальное модальное окно записи.
// mode "time"  : дата + время (экскурсия, занятия, специалисты)
// mode "nanny" : дата + время + выбор няни (занятые няни недоступны)
// =================================================================
const DOW = ["Вс", "Пн", "Вт", "Ср", "Чт", "Пт", "Сб"];

function BookingModal({ params, content, onClose, onConfirm }) {
  const mode = params.mode || "time";
  const now = new Date();
  const minMs = MIN_LEAD_HOURS * 3600 * 1000;

  const visit = visitFormats.find((format) => format.kind === params.kind && format.id === params.refId);
  const [availability, setAvailability] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [chosenDate, setSelectedDate] = useState(params.initialDate || null);
  const [selectedTime, setSelectedTime] = useState(null);
  const [busy, setBusy] = useState(mode === "nanny" ? null : []);

  useEffect(() => {
    if (mode === "nanny") fetchBusyIds().then(setBusy);
  }, [mode]);

  useEffect(() => {
    if (!visit) return;
    const controller = new AbortController();
    fetchFormats(visit.id, controller.signal)
      .then(setAvailability)
      .catch((error) => {
        if (!controller.signal.aborted) setLoadError(error.message);
      });
    return () => controller.abort();
  }, [visit, attempt]);

  const format = visit && (availability?.formats[visit.id] ?? visit);
  const title = format
    ? (format.kind === "tour" ? "Экскурсия: " : "Консультация: ") + format.title
    : params.title;
  const busyVisits = new Set(availability?.busy);
  const today = visit ? fromKey(new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Moscow" }).format(now)) : now;
  const dates = Array.from({ length: visit ? MAX_DAYS_AHEAD + 1 : 21 }, (_, index) => {
    const dayObj = addDays(today, index);
    const key = toKey(dayObj);
    const times = visit ? (availability ? formatTimes(format, key, busyVisits) : []) : getSlotTimes(params.kind, params.refId, key, content);
    return { key, dayObj, times: times.filter((time) => {
      const lead = (visit ? visitSlotStart(key, time) : slotStart(key, time)) - now;
      return lead >= minMs && (!visit || lead <= MAX_DAYS_AHEAD * 24 * 3600 * 1000);
    }) };
  }).filter((date) => !visit || date.times.length > 0);
  const selectedDate = chosenDate ?? dates[0]?.key;
  const times = dates.find((date) => date.key === selectedDate)?.times ?? [];

  const isNannyBusy = (n, time) =>
    (busy || []).includes(
      makeBookingId({ kind: "nanny", refId: n.id, date: selectedDate, time })
    );
  const freeNannies = (time) =>
    getNanniesAt(selectedDate, time).filter((n) => !isNannyBusy(n, time));

  const handleConfirm = () => {
    if (!times.includes(selectedTime)) return alert("Пожалуйста, выберите доступное время");
    if (mode === "nanny") {
      const nanny = freeNannies(selectedTime)[0];
      if (!nanny) return alert("На это время нет свободных мест. Выберите другое время.");
      return onConfirm({
        kind: "nanny",
        refId: nanny.id,
        title: "Няня на час",
        date: selectedDate,
        time: selectedTime,
      });
    }
    onConfirm({
      kind: params.kind,
      refId: params.refId,
      title,
      date: selectedDate,
      time: selectedTime,
      ...(visit && { visitRevision: format.revision ?? 0 }),
    });
  };

  const heading =
    "Выберите время";

  return (
    <div className="cl-overlay" onClick={onClose}>
      <div className="cl-modal" onClick={(e) => e.stopPropagation()}>
        <button className="cl-close" data-analytics="booking-close" onClick={onClose}>
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M5 5l14 14M19 5L5 19" /></svg>
        </button>
        <h3>{heading}</h3>
        <p className="kg-paragraph">{title}</p>

        {loadError ? (
          <div role="alert">
            <p className="cl-empty">{loadError}</p>
            <button className="kg-btn kg-btn-secondary" onClick={() => {
              setLoadError("");
              setAttempt((current) => current + 1);
            }}>Повторить</button>
          </div>
        ) : visit && !availability ? (
          <p className="cl-empty" role="status">Загружаем расписание…</p>
        ) : dates.length === 0 ? (
          <p className="cl-empty">Нет доступных дней. Позвоните администратору.</p>
        ) : (
          <div className="calendar-strip" style={{ marginTop: 0, paddingBottom: 0 }}>
            {dates.map(({ key, dayObj }) => (
              <button
                key={key}
                className={`calendar-day ${selectedDate === key ? "active" : ""}`}
                data-analytics="booking-date"
                onClick={() => { setSelectedDate(key); setSelectedTime(null); }}
              >
                <span className="calendar-dow">{DOW[dayObj.getDay()]}</span>
                <span className="calendar-date">{dayObj.getDate()}</span>
              </button>
            ))}
          </div>
        )}

        {dates.length > 0 && (
          <div className="time-slots">
            {busy === null ? (
              <p className="cl-empty" style={{ marginTop: "10px" }}>Загружаем свободное время…</p>
            ) : times.length === 0 ? (
              <p className="cl-empty" style={{ marginTop: "10px" }}>Нет свободного времени</p>
            ) : (
              times.map((t) => {
                const full = mode === "nanny" && freeNannies(t).length === 0;
                return (
                  <button
                    key={t}
                    disabled={full}
                    className={`time-slot ${selectedTime === t ? "active" : ""}`}
                    data-analytics="booking-time"
                    onClick={() => { setSelectedTime(t); }}
                  >
                    {t}
                  </button>
                );
              })
            )}
          </div>
        )}

        <button className="kg-btn kg-btn-primary" data-analytics="booking-continue" onClick={handleConfirm} disabled={!times.includes(selectedTime)} style={{ marginTop: "20px" }}>
          Продолжить
        </button>
      </div>
    </div>
  );
}


// =================================================================
// 2. Главная страница (Вывод активных записей)
// =================================================================

function HomeContent({ state, onCancel, bookTour, content, statuses, onBookEvent }) {
  const block = (id) => content.home.find((item) => item.id === id);
  const promo = block("promo");
  const address = block("address");
  const schedule = block("schedule");
  const customBlocks = content.home.filter((item) => !["promo", "address", "schedule"].includes(item.id));
  const addressLines = (address?.content ?? "").split("\n").filter(Boolean);
  const mapUrl = mapUrlFor(address?.full || address?.content?.replace(/\n/g, " "));

  const handleCancel = onCancel;
  return (
    <>
      {promo && (promo.heading || promo.content) && (
        <section className="promo-card">
          {promo.heading && <h2 className="promo-title">{promo.heading}</h2>}
          {promo.content && <p className="promo-text">{promo.content}</p>}
          {promo.buttonText && (
            <button className="promo-btn" data-analytics="promo-button" onClick={bookTour}>{promo.buttonText}</button>
          )}
        </section>
      )}

      <div className="page-heading">
        <h1>Информация</h1>
      </div>

      <div className="information-card">
        <p>
          Адрес:
          <br />
          <a
            className="info-address"
            href={mapUrl}
            target="_blank"
            rel="noopener noreferrer"
            data-analytics="home-map"
            onClick={(e) => openExternal(e, mapUrl)}
          >
            {addressLines.map((line, index) => (
              <React.Fragment key={index}>
                {index > 0 && <br />}
                {line}
              </React.Fragment>
            ))}
          </a>
        </p>

        <p className="phone">
          Телефон:{" "}
          <a data-analytics="home-phone" href="tel:+79936181618" onClick={callAdmin}>+7 (993) 618-16-18</a>
        </p>
      </div>

      <button
        className="tour-btn"
        data-analytics="tour-formats"
        onClick={bookTour}
      >
        Записаться на экскурсию
      </button>

      {state.list.length === 0 ? (
        <div className="schedule-card"><p>Вашего расписания пока нет</p></div>
      ) : (
        <div className="booking-list">
          {state.list.map(b => (
            <div key={b.id} className="booking-card">
              <div className="booking-header">
                <img src={scheduleIcon} alt="" />
                {formatShortDate(b.date)}{b.allDay ? "" : ` ${b.time}`}
              </div>
              <p className="booking-title">{b.title}</p>
              <div className="booking-actions">
                {IS_DEV && statuses[b.recordId] === "new" ? (
                  <span className="booking-pending">Ждёт подтверждения</span>
                ) : (
                  <img className="booking-approved" src={approveIcon} alt="Подтверждено" />
                )}
                <button className="booking-cancel" data-analytics="booking-cancel" onClick={() => handleCancel(b)}>Отменить</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {schedule?.entries?.length > 0 && (
        <section className="day-schedule">
          <h2 className="events-heading">{schedule.title || "Распорядок дня"}</h2>
          <div className="day-grid">
            {[...schedule.entries].sort((a, b) => a.time.localeCompare(b.time)).map((entry) => (
              <div className="day-cell" key={entry.id}>
                <time>{entry.time}</time>
                <span>{entry.title}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {customBlocks.map((item) => (
        <section className="custom-block" key={item.id}>
          <h2 className="events-heading">{item.title}</h2>
          {item.content && <p className="custom-block-text">{item.content}</p>}
        </section>
      ))}

      <EventsSection
        events={content.events}
        fullAddress={address?.full || addressLines.join(" ")}
        state={state}
        onBook={onBookEvent}
        onCancel={onCancel}
      />
    </>
  );
}

/* Детский сад: выбор формата и подробности */

const formats = [
  {
    id: "full",
    cardLines: ["Полный день", "8:00-19:00"],
    title: "Полный день 8:00-19:00",
    lead: "Детский сад полного дня · 2+",
    list: [
      "Пн–Пт, 8:00–19:00",
      "4-разовое питание",
      "Небольшая группа",
      "Развивающие занятия в течение дня",
      "Логопед, Английский язык, Шахматы и Хореография - в рамках детского сада",
      "Дневной сон и прогулки",
      "ЖК Одинцово-1",
    ],
    price: "33 000 ₽/мес. + питание 400 ₽/день",
    cta: "Записаться на экскурсию",
  },
  {
    id: "short",
    cardLines: ["Группа кратковременного", "пребывания", "8:00-12:00"],
    title: "Группа кратковременного пребывания 8:00-12:00",
    lead: "Группа кратковременного пребывания · 2+",
    list: [
      "Пн–Пт, 8:00–12:00",
      "Мягкая адаптация к саду, сопровождение психолога на всех этапах адаптации",
      "Игры, занятия, ежедневные прогулки",
      "Питание по желанию",
      "Небольшая группа",
    ],
    price: "25 000 ₽/мес.",
    cta: "Записаться на экскурсию",
  },
  {
    id: "weekend",
    cardLines: ["Сад", "выходного дня"],
    title: "Сад выходного дня",
    lead: "Сад выходного дня · 2+",
    list: [
      "Суббота и воскресенье",
      "10:00 - 14:00",
      "15:00 - 19:00",
      "Игры, занятия и присмотр",
      "На территории «Матрёшки»",
    ],
    note: "Посещение по предварительной записи",
    cta: "Записаться на экскурсию",
  },
  {
    id: "nanny",
    cardLines: ["Няня на час"],
    title: "Няня на час",
    list: [
      "Персональный присмотр за ребёнком на территории центра",
      "Подходит, когда родителям нужно освободить несколько часов",
    ],
    paragraph:
      "Выберите день и время",
    cta: "Забронировать время",
  },
];

function KindergartenContent({ startBooking }) {
  const [formatId, setFormatId] = useState(null);
  const format = formats.find((f) => f.id === formatId);

  // замените ссылку на вашего бота / администратора
  const openChat = () =>
    window.Telegram?.WebApp?.openTelegramLink("https://t.me/kiraen07");

  // Экран 1: выбор карточки
  if (!format) {
    return (
      <div className="kg-page">
        <div className="page-heading"><h1>Детский сад</h1></div>
        <p className="kg-subtitle">Выберите удобный формат:</p>
        <div className="kg-grid">
          {formats.map((f) => (
            <button key={f.id} className="kg-card" data-analytics={"garden-" + f.id} onClick={() => setFormatId(f.id)}>
              {f.cardLines.map((line) => <span key={line}>{line}</span>)}
              {f.id === "short" && <img className="kg-card-flower" src={flowerRight} alt="" />}
              {f.id === "weekend" && <img className="kg-card-cherry" src={cherry} alt="" />}
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="kg-page kg-detail">
      <button className="kg-back" data-analytics="garden-back" onClick={() => setFormatId(null)}>
        <svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 14L4 9l5-5" /><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" /></svg>
      </button>
      <div className="page-heading"><h1>Выбор формата</h1></div>
      <h2 className="kg-format-title">{format.title}</h2>
      {format.lead && <p className="kg-lead">{format.lead}</p>}
      <ul className="kg-list">{format.list.map((item) => <li key={item}>{item}</li>)}</ul>
      {format.paragraph && <p className="kg-paragraph">{format.paragraph}</p>}
      {format.note && <p className="kg-note">{format.note}</p>}
      {format.price && <p className="kg-price">{format.price}</p>}
      <div className="kg-actions">
        {/* Кнопка теперь открывает модалку бронирования вместо чата */}
        <button className="kg-btn kg-btn-primary" data-analytics={"garden-book-" + format.id} onClick={() => {
           if (format.id === "nanny") {
             startBooking("nanny", "nanny", "Няня на час", null, { mode: "nanny" });
           } else {
             startBooking("tour", format.id, format.title);
           }
        }}>
          {format.cta}
        </button>
        <button className="kg-btn kg-btn-secondary" data-analytics="garden-question" onClick={openChat}>Задать вопрос</button>
      </div>
    </div>
  );
}


// В мини-аппе никаких эмодзи: вычищаем и из заводских данных, и из того, что ввели в админке
const plain = (text = "") => text.replace(/[\p{Extended_Pictographic}\u200d\ufe0f]/gu, "").replace(/\s+/g, " ").trim();

function ClassesContent({ state, startBooking, onCancel, content }) {
  const [ageId, setAgeId] = useState(null);
  const [openItem, setOpenItem] = useState(null);
  const [selectedDate, setSelectedDate] = useState(toKey(new Date()));
  const groups = ageGroups.map((group) => ({ ...group, items: content.classes.filter((item) => item.age === group.label) }));
  const age = groups.find((group) => group.id === ageId);
  const openChat = () => {
    const url = "https://t.me/kiraen07";
    const telegram = window.Telegram?.WebApp;
    if (telegram?.initData) telegram.openTelegramLink(url);
    else window.open(url, "_blank", "noopener,noreferrer");
  };

  const dates = age ? Array.from({ length: 14 }, (_, i) => {
    const dayObj = addDays(new Date(), i);
    return { key: toKey(dayObj), dayObj };
  }) : [];

  const isBooked = (item) => state.list.some(
    (booking) => booking.kind === "class" && booking.refId === item.id && booking.date === selectedDate
  );
  const book = (item) => {
    setOpenItem(null);
    startBooking("class", item.id, `Занятие: ${plain(item.name)}`, selectedDate);
  };
  const bookedRecord = (item) => state.list.find(
    (booking) => booking.kind === "class" && booking.refId === item.id && booking.date === selectedDate
  );
  const bookingButton = (item) => isBooked(item) ? (
    <button className="cl-action cancel" data-analytics="class-cancel" data-class={item.id}
      onClick={() => { setOpenItem(null); onCancel(bookedRecord(item)); }}>Отменить</button>
  ) : (
    <button className="cl-action" data-analytics="class-booking" data-class={item.id}
      onClick={() => book(item)}>Записаться</button>
  );

  return (
    <div className="cl-page">
      <div className="page-heading"><h1>Занятия для детей</h1></div>
      <p className="cl-subtitle">{age ? `Для возраста ${age.label}` : "Сколько лет ребёнку?"}</p>

      <div className="cl-tabs">
        {groups.map((group) => (
          <button key={group.id} data-analytics="classes-age" aria-pressed={group.id === ageId}
            className={group.id === ageId ? "cl-tab active" : "cl-tab"} onClick={() => setAgeId(group.id)}>
            {group.label}
          </button>
        ))}
      </div>

      {age && (age.items.length === 0 ? (
        <p className="cl-empty">Занятия для этого возраста пока не добавлены.</p>
      ) : (
        <>
          <div className="calendar-strip">
            {dates.map(({ key, dayObj }) => (
              <button key={key} className={`calendar-day ${selectedDate === key ? "active" : ""}`}
                data-analytics="classes-date" aria-pressed={selectedDate === key} onClick={() => setSelectedDate(key)}>
                <span className="calendar-dow">{DOW[dayObj.getDay()]}</span>
                <span className="calendar-date">{dayObj.getDate()}</span>
              </button>
            ))}
          </div>

          <ul className="cl-list">
            {age.items.map((item) => (
              <li className="cl-card" key={item.id}>
                {isBooked(item) && <img className="cl-booked-icon" src={approveIcon} alt="Записан" />}
                <button className="cl-card-name" data-analytics="class-details" data-class={item.id} onClick={() => setOpenItem(item)}>
                  {plain(item.name)} {item.badge && <span>{item.badge}</span>}
                </button>
                <div className="cl-card-bottom">
                  {item.price && <span className="cl-card-price">{item.price}</span>}
                  {bookingButton(item)}
                </div>
              </li>
            ))}
          </ul>
        </>
      ))}

      {openItem && (
        <div className="cl-overlay" onClick={() => setOpenItem(null)}>
          <div className="cl-modal class-detail" role="dialog" aria-modal="true" aria-labelledby="class-detail-title"
            onClick={(event) => event.stopPropagation()}>
            <button className="cl-close" data-analytics="class-close" aria-label="Закрыть" onClick={() => setOpenItem(null)}>
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M5 5l14 14M19 5L5 19" /></svg>
            </button>
            <h3 id="class-detail-title">{plain(openItem.name)}{openItem.badge && ` • ${openItem.badge}`}</h3>
            {openItem.description && (
              <ul className="cl-details">{openItem.description.split("\n").map(plain).filter(Boolean).map((detail) => <li key={detail}>{detail}</li>)}</ul>
            )}
            {openItem.price && <p className="cl-card-price">{openItem.price}</p>}
            <p>Записать ребёнка?</p>
            <div className="kg-actions">
              {bookingButton(openItem)}
              <button className="kg-btn kg-btn-secondary" data-analytics="class-question" data-class={openItem.id}
                onClick={openChat}>Задать вопрос</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* Специалисты */

const specialists = [
  {
    id: "speech",
    button: "Логопед",
    title: "Логопед",
    intro: "Помогаем, если ребёнок:",
    bullets: [
      "плохо говорит или говорит мало;",
      "не произносит отдельные звуки;",
      "испытывает сложности с речью.",
    ],
    outro: "Можно начать с консультации специалиста.",
    actions: [
      { label: "Записаться", kind: "primary" },
      { label: "Задать вопрос", kind: "secondary" },
    ],
  },
  {
    id: "neuro",
    button: "Нейропсихолог",
    title: "Нейропсихолог",
    intro: "Помогаем, если ребёнок:",
    bullets: ["впишите сюда пункт"], // заполните текстом
    outro: "",
    actions: [
      { label: "Записаться", kind: "primary" },
      { label: "Задать вопрос", kind: "secondary" },
    ],
  },
  {
    id: "unknown",
    button: "Не знаю, помогите выбрать",
    title: "Не знаю, кого выбрать",
    intro: "Напишите в двух словах, что вас беспокоит.",
    bullets: [],
    outro:
      "Администратор подскажет, к какому специалисту лучше обратиться.",
    actions: [{ label: "Написать администратору", kind: "primary" }],
  },
];

function SpecialistsContent({ startBooking }) {
  const [openId, setOpenId] = useState(null);
  const spec = specialists.find((s) => s.id === openId);
  const openChat = () => window.Telegram?.WebApp?.openTelegramLink("https://t.me/kiraen07");

  return (
    <div className="lg-page">
      <div className="page-heading"><h1>Логопед/нейропсихолог</h1></div>
      <p className="lg-subtitle">Выберите удобный формат:</p>
      <div className="lg-choices">
        {specialists.map((s) => (
          <button key={s.id} className="lg-choice" data-analytics={"specialist-" + s.id} onClick={() => setOpenId(s.id)}>{s.button}</button>
        ))}
      </div>

      {spec && (
        <div className="cl-overlay" onClick={() => setOpenId(null)}>
          <div className="cl-modal lg-modal" onClick={(e) => e.stopPropagation()}>
            <button className="cl-close" data-analytics="specialist-close" onClick={() => setOpenId(null)}>
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M5 5l14 14M19 5L5 19" /></svg>
            </button>
            <h3>{spec.title}</h3>
            <p className="lg-text">{spec.intro}</p>
            {spec.bullets.length > 0 && <ul className="lg-bullets">{spec.bullets.map((b) => <li key={b}>{b}</li>)}</ul>}
            {spec.outro && <p className="lg-text">{spec.outro}</p>}
            
            <div className="lg-modal-actions">
              {spec.actions.map((a) => (
                <button
                  key={a.label}
                  data-analytics={a.kind === "primary" && spec.id !== "unknown" ? "specialist-book-" + spec.id : "specialist-question"}
                  className={a.kind === "primary" ? "kg-btn kg-btn-primary" : "kg-btn kg-btn-secondary"}
                  onClick={() => {
                    if (a.kind === "primary" && spec.id !== "unknown") {
                       startBooking("specialist", spec.id, spec.title);
                    } else {
                       openChat();
                    }
                  }}
                >
                  {a.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* Главный экран с навигацией по разделам */

function MainScreen({ state, setState, profile, setProfile }) {
  const [activeSection, setActiveSection] = useState("home");
  const content = useSiteContent();
  const statuses = useBookingStatuses();

  // Если администратор отменил запись в админке (dev), убираем её из расписания пользователя
  useEffect(() => {
    if (!IS_DEV) return;
    const cancelled = state.list.filter((b) => b.recordId && statuses[b.recordId] === "cancelled");
    if (cancelled.length === 0) return;
    setState((prev) => ({ ...prev, list: prev.list.filter((b) => !cancelled.some((c) => c.id === b.id)) }));
    alert(`Администратор отменил запись: ${cancelled.map((b) => b.title).join(", ")}. Позвоните, если есть вопросы.`);
  }, [statuses, state.list, setState]);
  
  // Состояния для универсального бронирования
  const [bookingParams, setBookingParams] = useState(null); 
  const [showAuth, setShowAuth] = useState(false);
  const [pendingSlot, setPendingSlot] = useState(null); 

  // Вызывается из любого раздела, открывает модалку с датой/временем
  const [saving, setSaving] = useState(false);

  const startBooking = (kind, refId, title, initialDate = null, extra = {}) => {
    setBookingParams({ kind, refId, title, initialDate, ...extra });
  };

  // Отмена записи (из расписания на главной и из списка занятий)
  const cancelBooking = (booking) => {
    if (!booking) return;
    const error = checkCancel(booking);
    if (error) return alert(error);
    if (!window.confirm(`Точно отменить запись на "${booking.title}"?`)) return;
    setState((prev) => ({
      ...prev,
      list: prev.list.filter((b) => b.id !== booking.id),
      cancels: [...prev.cancels, Date.now()],
    }));
    if (IS_DEV && booking.recordId) setBookingStatus(booking.recordId, "cancelled", "user");
    sendToSheet("cancel", booking, profile);
  };

  // Запись на мероприятие: дата и время уже известны, окно выбора не нужно
  const bookEvent = (event, session) => {
    handleTimeSelected({
      kind: "event",
      refId: event.id,
      title: `Мероприятие: ${event.name}${session.ages ? ` (${session.ages})` : ""}`,
      date: event.date,
      time: session.time,
    });
  };

  // Вызывается, когда пользователь выбрал дату и время
  const handleTimeSelected = (slot) => {
    setBookingParams(null);
    if (!profile) {
      setPendingSlot(slot);
      setShowAuth(true); // Запрашиваем номер, если его еще нет
    } else {
      finalizeBooking(slot, profile);
    }
  };

  const handleAuthSave = (newProfile) => {
    setProfile(newProfile);
    setShowAuth(false);
    if (pendingSlot) {
      finalizeBooking(pendingSlot, newProfile);
      setPendingSlot(null);
    }
  };

  const finalizeBooking = async (slot, userProfile) => {
    const error = checkBooking(state, slot);
    if (error) return alert(error);

    slot.id = makeBookingId(slot);
    slot.recordId = makeRecordId();

    setSaving(true);
    const res = await sendToSheet("book", slot, userProfile);
    setSaving(false);

    if (slot.visitRevision !== undefined && (res.status === "busy" || res.status === "unavailable")) {
      return alert("Расписание изменилось или время уже занято. Откройте форму записи и выберите время заново.");
    }
    if (res.status === "busy") {
      return alert("Эту няню на выбранное время уже забронировали. Выберите другую няню или другое время.");
    }
    if ((slot.kind === "nanny" || slot.visitRevision !== undefined) && res.status !== "success") {
      return alert("Не удалось подтвердить бронь. Проверьте интернет и попробуйте ещё раз.");
    }

    setState(prev => ({ ...prev, list: [...prev.list, slot] }));
    addBooking(slot, userProfile, { id: tgUserId(), username: tgUsername() });
    alert("Вы успешно записаны! Запись добавлена в ваше расписание на главном экране.");
    setActiveSection("home"); // Перебрасываем на главную, чтобы показать расписание
  };

  return (
    <section className="main-screen">
      {/* Универсальные модалки (поверх всех экранов) */}
      {bookingParams && <BookingModal params={bookingParams} content={content} onClose={() => setBookingParams(null)} onConfirm={handleTimeSelected} />}
      {saving && <div className="cl-overlay"><div className="cl-modal"><p>Записываем…</p></div></div>}
      {showAuth && <AuthModal onSave={handleAuthSave} onCancel={() => setShowAuth(false)} />}

      <main className={activeSection === "home" ? "content-area" : "content-area static"} key={activeSection}>
        {activeSection === "home" && <HomeContent state={state} onCancel={cancelBooking} bookTour={() => startBooking("tour", "garden", "Экскурсия по саду")} content={content} statuses={statuses} onBookEvent={bookEvent} />}
        {activeSection === "kindergarten" && <KindergartenContent startBooking={startBooking} />}
        {activeSection === "classes" && <ClassesContent state={state} startBooking={startBooking} onCancel={cancelBooking} content={content} />}
        {activeSection === "doctors" && <SpecialistsContent startBooking={startBooking} />}
      </main>
      
      <nav className="bottom-navigation">
        {sections.map((section) => (
          <button
            key={section.id}
            data-analytics={"nav-" + section.id}
            className={activeSection === section.id ? "nav-item active" : "nav-item"}
            onClick={() => setActiveSection(section.id)}
          >
            <span className="nav-icon" style={{ "--icon": `url("${section.icon}")` }} />
          </button>
        ))}
      </nav>
    </section>
  );
}


// Все картинки грузим заранее, пока идёт заставка, чтобы иконки не появлялись с задержкой
const ALL_IMAGES = [
  flowerLeft, flowerRight, logo, cherry, bear, scheduleIcon, homeIcon, docIcon,
  gardenIcon, mainFlower, halloweenImg, phoneIcon, mapPoint, approveIcon,
];

export default function App() {
  const [screen, setScreen] = useState("splash");

  useEffect(collectAnalytics, []);

  useEffect(() => {
    ALL_IMAGES.forEach((src) => {
      const img = new Image();
      img.src = src;
      img.decode?.().catch(() => {});
    });
  }, []);
  
  // Добавляем хранилище записей и профиля
  const [state, setState] = useState({ list: [], cancels: [] });
  const [profile, setProfile] = useState(null);
  const [stateLoaded, setStateLoaded] = useState(false);

  // Загружаем данные при старте и запускаем таймеры
  useEffect(() => {
    loadState().then(s => {
      setState(pruneState(s));
      setStateLoaded(true);
    });
    loadProfile().then(p => setProfile(p));

    const welcomeTimer = setTimeout(() => {
      setScreen("welcome");
    }, 2200);

    const homeTimer = setTimeout(() => {
      setScreen("home");
    }, 5200);

    return () => {
      clearTimeout(welcomeTimer);
      clearTimeout(homeTimer);
    };
  }, []);

  // Автоматически сохраняем данные при любом их изменении
  // Сохраняем только после загрузки: иначе пустой список успевает затереть сохранённые записи
  useEffect(() => { if (stateLoaded) saveState(state); }, [state, stateLoaded]);
  useEffect(() => { if (profile) saveProfile(profile); }, [profile]);

  return (
    <div className="app-wrapper">
      <div className="screen-container">
        {screen === "splash" && <SplashScreen />}
        {screen === "welcome" && <WelcomeScreen />}
        {screen === "home" && (
          <MainScreen 
            state={state} 
            setState={setState} 
            profile={profile} 
            setProfile={setProfile} 
          />
        )}
      </div>
    </div>
  );
}