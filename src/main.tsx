import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './styles.css';

const arrival = document.getElementById('arrival');
arrival?.addEventListener('transitionend', event => {
  if (event.target === arrival && event.propertyName === 'opacity') arrival.remove();
});

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
