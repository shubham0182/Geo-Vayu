const STATES = [
  'Andhra Pradesh','Arunachal Pradesh','Assam','Bihar','Chhattisgarh','Goa','Gujarat',
  'Haryana','Himachal Pradesh','Jharkhand','Karnataka','Kerala','Madhya Pradesh',
  'Maharashtra','Manipur','Meghalaya','Mizoram','Nagaland','Odisha','Punjab',
  'Rajasthan','Sikkim','Tamil Nadu','Telangana','Tripura','Uttar Pradesh',
  'Uttarakhand','West Bengal',
];

const BASE_DATA = {
  'Andhra Pradesh': { temp: 28.5, rain: 12.3, hum: 72, aqi: 85, wind: 15.2 },
  'Arunachal Pradesh': { temp: 18.2, rain: 45.1, hum: 82, aqi: 45, wind: 8.5 },
  'Assam': { temp: 22.4, rain: 38.7, hum: 78, aqi: 62, wind: 10.1 },
  'Bihar': { temp: 24.1, rain: 8.5, hum: 65, aqi: 142, wind: 12.3 },
  'Chhattisgarh': { temp: 26.8, rain: 5.2, hum: 58, aqi: 78, wind: 14.5 },
  'Goa': { temp: 29.2, rain: 22.4, hum: 75, aqi: 55, wind: 18.2 },
  'Gujarat': { temp: 27.6, rain: 2.1, hum: 48, aqi: 95, wind: 16.8 },
  'Haryana': { temp: 20.5, rain: 15.3, hum: 55, aqi: 112, wind: 11.4 },
  'Himachal Pradesh': { temp: 12.8, rain: 32.6, hum: 68, aqi: 38, wind: 22.5 },
  'Jharkhand': { temp: 23.6, rain: 6.8, hum: 62, aqi: 88, wind: 13.2 },
  'Karnataka': { temp: 25.4, rain: 18.9, hum: 70, aqi: 58, wind: 14.8 },
  'Kerala': { temp: 30.1, rain: 28.5, hum: 80, aqi: 42, wind: 16.5 },
  'Madhya Pradesh': { temp: 25.2, rain: 3.8, hum: 52, aqi: 108, wind: 12.8 },
  'Maharashtra': { temp: 28.8, rain: 35.2, hum: 76, aqi: 72, wind: 20.4 },
  'Manipur': { temp: 19.5, rain: 42.8, hum: 84, aqi: 35, wind: 7.8 },
  'Meghalaya': { temp: 16.4, rain: 48.2, hum: 86, aqi: 32, wind: 9.2 },
  'Mizoram': { temp: 20.1, rain: 40.5, hum: 80, aqi: 38, wind: 8.4 },
  'Nagaland': { temp: 18.6, rain: 36.4, hum: 78, aqi: 40, wind: 7.5 },
  'Odisha': { temp: 27.4, rain: 10.2, hum: 68, aqi: 92, wind: 15.6 },
  'Punjab': { temp: 19.8, rain: 12.8, hum: 58, aqi: 118, wind: 10.8 },
  'Rajasthan': { temp: 24.6, rain: 0.8, hum: 35, aqi: 135, wind: 18.5 },
  'Sikkim': { temp: 14.2, rain: 38.5, hum: 82, aqi: 28, wind: 11.2 },
  'Tamil Nadu': { temp: 29.5, rain: 22.8, hum: 74, aqi: 75, wind: 16.2 },
  'Telangana': { temp: 26.8, rain: 4.5, hum: 56, aqi: 88, wind: 14.2 },
  'Tripura': { temp: 21.5, rain: 35.2, hum: 80, aqi: 45, wind: 8.8 },
  'Uttar Pradesh': { temp: 22.8, rain: 6.5, hum: 60, aqi: 125, wind: 12.5 },
  'Uttarakhand': { temp: 18.5, rain: 28.4, hum: 72, aqi: 55, wind: 15.2 },
  'West Bengal': { temp: 26.2, rain: 18.6, hum: 72, aqi: 98, wind: 14.8 },
};

function seedDatabase(db) {
  const today = new Date();
  const insert = db.prepare(`
    INSERT OR IGNORE INTO climate_data (state, district, date, temperature, rainfall, humidity, aqi, wind_speed)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertMany = db.transaction((rows) => {
    for (const row of rows) insert.run(...row);
  });

  const rows = [];
  for (const state of STATES) {
    const base = BASE_DATA[state];
    if (!base) continue;
    for (let d = 60; d >= 0; d--) {
      const date = new Date(today);
      date.setDate(date.getDate() - d);
      const dateStr = date.toISOString().split('T')[0];
      const jitter = (Math.random() - 0.5) * 0.3;
      rows.push([
        state, '',
        dateStr,
        (base.temp * (1 + jitter * 0.5)).toFixed(2),
        (base.rain * Math.max(0, 1 + jitter)).toFixed(2),
        Math.min(100, Math.round(base.hum * (1 + jitter * 0.3))),
        Math.round(base.aqi * (1 + jitter * 0.4)),
        (base.wind * (1 + jitter)).toFixed(2),
      ]);
    }
  }

  insertMany(rows);
  console.log(`Seeded ${rows.length} climate data rows`);
}

module.exports = { seedDatabase };
