import React, { useState, useEffect } from 'react';
import Dashboard from './components/Dashboard';
import FormViewer from './components/FormViewer';

export default function App() {
  const [route, setRoute] = useState<{ path: string; formId?: string }>({ path: 'dashboard' });

  useEffect(() => {
    // Basic reactive routing based on path
    const handleLocationChange = () => {
      const path = window.location.pathname;
      if (path.startsWith('/form/')) {
        const id = path.substring(6).split('/')[0]; // Extract id after /form/
        if (id) {
          setRoute({ path: 'form', formId: id });
          return;
        }
      }
      setRoute({ path: 'dashboard' });
    };

    // Listen to changes
    window.addEventListener('popstate', handleLocationChange);
    
    // Initial check
    handleLocationChange();

    return () => window.removeEventListener('popstate', handleLocationChange);
  }, []);

  if (route.path === 'form' && route.formId) {
    return <FormViewer formId={route.formId} />;
  }

  return <Dashboard />;
}
