const offset = -330;
const now = new Date();
const fakeNow = new Date(now.getTime());
fakeNow.getTimezoneOffset = () => offset;

const getLocalYYYYMMDD = (d) => {
  const o = d.getTimezoneOffset();
  return new Date(d.getTime() - o * 60 * 1000).toISOString().slice(0, 10);
};

console.log("Real Now:", now.toISOString());
console.log("Local YYYYMMDD:", getLocalYYYYMMDD(now));

const d15 = new Date(2026, 6, 15);
console.log("d15:", getLocalYYYYMMDD(d15));

const d16 = new Date(2026, 6, 16);
console.log("d16:", getLocalYYYYMMDD(d16));
