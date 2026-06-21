const PDFDocument = require('pdfkit');
const ExcelJS = require('exceljs');
const pool = require('../config/db');
const path = require('path');

exports.generateReport = async (req, res) => {
  try {
    const { format = 'pdf', state, type = 'climate', userId } = req.body;

    const data = await pool.query(
      'SELECT * FROM climate_data WHERE state = $1 ORDER BY date DESC LIMIT 100',
      [state]
    );

    if (format === 'excel') {
      return await generateExcelReport(res, state, data.rows);
    }

    return await generatePDFReport(res, state, data.rows);
  } catch (err) {
    console.error('Report generation error:', err);
    res.status(500).json({ error: 'Failed to generate report.', details: err.message });
  }
};

async function generatePDFReport(res, state, data) {
  const doc = new PDFDocument({ margin: 50, size: 'A4' });

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename=climate-report-${state}.pdf`);

  doc.pipe(res);

  doc.fontSize(24).font('Helvetica-Bold').text('India Climate Digital Twin', { align: 'center' });
  doc.fontSize(14).font('Helvetica').text(`Climate Report - ${state}`, { align: 'center' });
  doc.moveDown();
  doc.fontSize(10).text(`Generated on: ${new Date().toLocaleDateString()}`, { align: 'center' });
  doc.moveDown(2);

  if (data.length > 0) {
    const avgTemp = (data.reduce((s, r) => s + parseFloat(r.temperature), 0) / data.length).toFixed(1);
    const avgRain = (data.reduce((s, r) => s + parseFloat(r.rainfall), 0) / data.length).toFixed(1);
    const avgHumidity = (data.reduce((s, r) => s + parseFloat(r.humidity), 0) / data.length).toFixed(1);
    const avgAQI = (data.reduce((s, r) => s + parseFloat(r.aqi), 0) / data.length).toFixed(0);

    doc.fontSize(16).font('Helvetica-Bold').text('Summary', { underline: true });
    doc.moveDown(0.5);
    doc.fontSize(12).font('Helvetica').text(`Average Temperature: ${avgTemp}°C`);
    doc.text(`Average Rainfall: ${avgRain} mm`);
    doc.text(`Average Humidity: ${avgHumidity}%`);
    doc.text(`Average AQI: ${avgAQI}`);
    doc.moveDown(2);

    doc.fontSize(16).font('Helvetica-Bold').text('Historical Data', { underline: true });
    doc.moveDown(0.5);

    data.slice(0, 50).forEach(row => {
      doc.fontSize(9).font('Helvetica').text(
        `${row.date}: ${row.temperature}°C, ${row.rainfall}mm rain, ${row.humidity}% humidity, AQI: ${row.aqi}`
      );
    });
  } else {
    doc.fontSize(12).text('No climate data available for the selected state.');
  }

  doc.moveDown(2);
  doc.fontSize(8).text('India Climate Digital Twin - AI-Powered Climate Intelligence Platform', { align: 'center' });

  doc.end();
}

async function generateExcelReport(res, state, data) {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet(`${state} Climate Data`);

  sheet.columns = [
    { header: 'Date', key: 'date', width: 15 },
    { header: 'State', key: 'state', width: 20 },
    { header: 'District', key: 'district', width: 20 },
    { header: 'Temperature (°C)', key: 'temperature', width: 18 },
    { header: 'Rainfall (mm)', key: 'rainfall', width: 15 },
    { header: 'Humidity (%)', key: 'humidity', width: 15 },
    { header: 'AQI', key: 'aqi', width: 10 },
    { header: 'Wind Speed', key: 'wind_speed', width: 12 },
  ];

  sheet.getRow(1).font = { bold: true };

  data.forEach(row => {
    sheet.addRow(row);
  });

  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename=climate-data-${state}.xlsx`);

  await workbook.xlsx.write(res);
  res.end();
}
