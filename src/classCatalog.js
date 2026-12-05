export const ageGroups = [
  { id: "1-2", label: "1–2 года", items: [] },
  { id: "2-4", label: "2–4 года", items: [] },
  {
    id: "4-5",
    label: "4–5 лет",
    items: [
      {
        id: "chess",
        icon: "♟",
        name: "Шахматы",
        age: "4+",
        price: "750 ₽ / занятие",
        details: [
          "♟ Для начинающих и продолжающих",
          "👩‍🏫 Педагог с 10-летним опытом",
          "🧠 Логика, внимание и стратегическое мышление",
        ],
      },
      { id: "dance", icon: "💃", name: "Хореография" },
      { id: "music", icon: "🎵", name: "Музыка" },
      { id: "sand", icon: "🎨", name: "Песочная анимация" },
      { id: "science", icon: "🧪", name: "Научная лаборатория" },
    ],
  },
  { id: "5-6", label: "5–6 лет", items: [] },
  { id: "6+", label: "6+", items: [] },
];
