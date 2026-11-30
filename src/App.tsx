import { BrowserRouter, Navigate, Routes, Route, useSearchParams } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import Items from './pages/Items';
import ItemDetail from './pages/ItemDetail';
import History from './pages/ServicesList';
import ServiceDetail from './pages/ServiceDetail';
import AddItem from './pages/AddItem';
import Notifications from './pages/Notifications';
import InsuranceList from './pages/InsuranceList';
import InsuranceDetail from './pages/InsuranceDetail';
import InsuranceForm from './pages/InsuranceForm';
import Settings from './pages/Settings';

const routerBasename = import.meta.env.BASE_URL.replace(/\/$/, '');

function ServicesRedirect() {
  const [params] = useSearchParams();
  const next = new URLSearchParams();
  const item = params.get('item');
  const period = params.get('period');
  if (item) next.set('item', item);
  if (period) next.set('period', period);
  const qs = next.toString();
  return <Navigate to={qs ? `/history?${qs}` : '/history'} replace />;
}

export default function App() {
  return (
    <BrowserRouter basename={routerBasename}>
      <AppProvider>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<Dashboard />} />
            <Route path="/items" element={<Items />} />
            <Route path="/items/:id" element={<ItemDetail />} />
            <Route path="/history" element={<History />} />
            <Route path="/services" element={<ServicesRedirect />} />
            <Route path="/service/:itemId/:subId" element={<ServiceDetail />} />
            <Route path="/add" element={<AddItem />} />
            <Route path="/notifications" element={<Notifications />} />
            <Route path="/insurance" element={<InsuranceList />} />
            <Route path="/insurance/add" element={<InsuranceForm />} />
            <Route path="/insurance/:id" element={<InsuranceDetail />} />
            <Route path="/insurance/:id/edit" element={<InsuranceForm />} />
            <Route path="/settings" element={<Settings />} />
          </Route>
        </Routes>
      </AppProvider>
    </BrowserRouter>
  );
}
