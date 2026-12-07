import { createContext, useContext, useEffect, useState } from 'react';
import api from '../api';

const DEFAULT_SOCIAL = {
  instagram: 'https://www.instagram.com/fc.xit.kyiv',
  telegram: 'https://t.me/fchitkyivchannel',
  facebook: 'https://www.facebook.com/share/g/1HvKB9AP2R/',
};

const DEFAULT_CONTACTS = {
  address: 'Київ, вул. Митрополита Андрея Шептицького, 22-Б',
  phone: '+38 (044) 517 60 68',
  email: 'fc.hit.kyiv@ukr.net',
};

const SiteSettingsContext = createContext({
  social: DEFAULT_SOCIAL,
  contacts: DEFAULT_CONTACTS,
  reloadSocial: async () => {},
  reloadContacts: async () => {},
});

export function SiteSettingsProvider({ children }) {
  const [social, setSocial] = useState(DEFAULT_SOCIAL);
  const [contacts, setContacts] = useState(DEFAULT_CONTACTS);

  const reloadSocial = async () => {
    try {
      const res = await api.get('/settings/social');
      setSocial({ ...DEFAULT_SOCIAL, ...res.data });
    } catch {
      setSocial(DEFAULT_SOCIAL);
    }
  };

  const reloadContacts = async () => {
    try {
      const res = await api.get('/settings/contacts');
      setContacts({ ...DEFAULT_CONTACTS, ...res.data });
    } catch {
      setContacts(DEFAULT_CONTACTS);
    }
  };

  useEffect(() => {
    reloadSocial();
    reloadContacts();
  }, []);

  return (
    <SiteSettingsContext.Provider value={{ social, contacts, reloadSocial, reloadContacts }}>
      {children}
    </SiteSettingsContext.Provider>
  );
}

export function useSiteSettings() {
  return useContext(SiteSettingsContext);
}
