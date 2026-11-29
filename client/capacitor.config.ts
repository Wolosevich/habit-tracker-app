import { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.habittracker.app", // Уникальный ID приложения (латиницей, без пробелов)
  appName: "Habit Tracker", // Название, которое будет на иконке телефона
  webDir: "dist", // Папка, куда Vite собирает фронтенд
  server: {
    androidScheme: "https", // Обязательно для корректной работы авторизации на Android
  },
};

export default config;
