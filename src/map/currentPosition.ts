import type { ReportLocation } from "../reportLocation";

const reasons: Record<number, string> = {
  1: "المتصفح منع الوصول إلى موقعك. اسمح به من إعدادات الموقع ثم حاول مجددًا.",
  2: "تعذّر تحديد موقعك الآن. تأكد من تشغيل خدمة الموقع (GPS).",
  3: "استغرق تحديد موقعك وقتًا طويلًا. حاول مجددًا.",
};

export function currentPosition() {
  return new Promise<ReportLocation>((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ latitude: coords.latitude, longitude: coords.longitude }),
      ({ code }) => reject(new Error(reasons[code])),
      { enableHighAccuracy: true, timeout: 15000 },
    );
  });
}
