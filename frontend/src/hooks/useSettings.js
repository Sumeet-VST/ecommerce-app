import { useEffect, useState } from 'react';
import api from '../services/api.js';

export default function useSettings() {
  const [settings, setSettings] = useState(null);

  useEffect(() => {
    api
      .get('/settings')
      .then((res) => setSettings(res.data.data))
      .catch(() => {}); // pages fall back to their default text
  }, []);

  return settings;
}