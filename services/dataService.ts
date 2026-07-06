import { ExchangeRates, MarketDataPoint } from '../types';

// CPI and exchange rate data are loaded from the CSV files at the repo root.
// To update the data, replace GRETL_TUFE.csv / GRETL_Kurlar.csv and rebuild.
import TUFE_CSV_DATA from '../GRETL_TUFE.csv?raw';
import RATES_CSV_DATA from '../GRETL_Kurlar.csv?raw';

const parseRates = (csv: string): ExchangeRates => {
    const lines = csv.trim().split('\n');
    const rates: ExchangeRates = {};
    
    for(let i=1; i<lines.length; i++) {
        const line = lines[i].trim();
        if(!line) continue;
        const parts = line.split(',');
        const dateParts = parts[0].split('/');
        if(dateParts.length === 3) {
            const key = `${dateParts[2]}-${dateParts[1]}`;
            rates[key] = {
                BRENT_USD: parseFloat(parts[1]),
                BRENT_TL: parseFloat(parts[2]),
                USD: parseFloat(parts[3]),
                EUR: parseFloat(parts[4]),
                GBP: parseFloat(parts[5])
            };
        }
    }
    return rates;
}

const parseCSV = (csv: string): any[] => {
  if (!csv) return [];
  const lines = csv.replace(/\r/g, '').trim().split('\n');
  if (lines.length < 2) return [];

  const splitLine = (line: string) => {
      const result = [];
      let current = '';
      let inQuote = false;
      for (let i = 0; i < line.length; i++) {
          const char = line[i];
          if (char === '"') {
              inQuote = !inQuote;
          } else if (char === ',' && !inQuote) {
              result.push(current);
              current = '';
          } else {
              current += char;
          }
      }
      result.push(current);
      return result;
  };

  let headerLineIndex = 0;
  for (let i = 0; i < lines.length; i++) {
      if (lines[i].startsWith('Tarih') || lines[i].startsWith('Date')) {
          headerLineIndex = i;
          break;
      }
  }

  const headerLine = lines[headerLineIndex];
  const headers = splitLine(headerLine).map(h => h.trim().replace(/^"|"$/g, ''));
  
  const data = [];
  for (let i = 0; i < lines.length; i++) {
      if (i === headerLineIndex) continue;
      const line = lines[i];
      if (!line.trim()) continue;
      
      const values = splitLine(line).map(v => v.trim().replace(/^"|"$/g, ''));
      const row: any = {};
      let hasDate = false;

      headers.forEach((header, index) => {
          const val = values[index];
          if (header === 'Tarih' || header === 'Date') {
              if (val && val.includes('/')) {
                  const parts = val.split('/');
                  if (parts.length === 3) {
                      row['date'] = `${parts[2]}-${parts[1]}-${parts[0]}`;
                      row['timestamp'] = new Date(row['date']).getTime();
                      hasDate = true;
                  }
              } else if (val && val.includes('-')) {
                   row['date'] = val;
                   row['timestamp'] = new Date(val).getTime();
                   hasDate = true;
              }
          } else {
              const num = parseFloat(val);
              row[header] = isNaN(num) ? null : num;
          }
      });
      
      if (hasDate) {
          data.push(row);
      }
  }
  return data;
};

export const loadMarketData = async (): Promise<{ data: MarketDataPoint[], items: string[] }> => {
    const rawCpiData = parseCSV(TUFE_CSV_DATA);
    const fxMap = parseRates(RATES_CSV_DATA);

    const marketData: MarketDataPoint[] = rawCpiData.map((row: any) => {
        const date = row.date;
        if(!date) return null;
        
        const monthKey = date.substring(0, 7); // YYYY-MM
        const rates = fxMap[monthKey] || {}; 
        
        return {
            ...row,
            _rates: rates
        };
    }).filter(Boolean) as MarketDataPoint[];
    
    marketData.sort((a, b) => a.timestamp - b.timestamp);

    const items = Object.keys(rawCpiData[0] || {}).filter(k => 
        k !== 'date' && k !== 'timestamp' && k !== 'Tarih' && k !== 'Date'
    );

    return { data: marketData, items };
};
