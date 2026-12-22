import { useState, useEffect, useCallback, useRef } from 'react';
import { FiPackage, FiShoppingBag, FiLogOut, FiPlus, FiEdit2, FiTrash2, FiUsers, FiFileText, FiBarChart2, FiCreditCard, FiDownload, FiClock } from 'react-icons/fi';
import toast from 'react-hot-toast';
import api, { getImageUrl } from '../api';
import { useAuth } from '../context/AuthContext';
import AnalyticsPanel from '../components/AnalyticsPanel';
import Seo from '../components/Seo';

const ROLE_LABELS = { admin: 'адмін', accountant: 'бухгалтер', warehouse: 'склад' };

export default function AdminDashboard() {
  const { admin, logout } = useAuth();
  const role = admin?.role || 'admin';

  const defaultTab = role === 'accountant' ? 'orders' : role === 'warehouse' ? 'queue' : 'products';
  const [tab, setTab] = useState(defaultTab);
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [orderStatusFilter, setOrderStatusFilter] = useState([]);
  const [orderPaymentFilter, setOrderPaymentFilter] = useState([]);
  const [orderPresetFilter, setOrderPresetFilter] = useState('');
  const [orderSearch, setOrderSearch] = useState('');
  const [exportingOrders, setExportingOrders] = useState(false);
  const [categories, setCategories] = useState([]);
  const [users, setUsers] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);

  const canProducts = role === 'admin' || role === 'warehouse' || role === 'accountant';
  const canCreateProduct = role === 'admin' || role === 'warehouse' || role === 'accountant';
  const canOrders = role === 'admin' || role === 'accountant' || role === 'warehouse';
  const canOrderStatus = role === 'admin' || role === 'warehouse' || role === 'accountant';
  const canPaymentStatus = role === 'admin' || role === 'accountant';
  const canUsers = role === 'admin';
  const canAnalytics = role === 'admin' || role === 'accountant';
  const canPayment = role === 'admin' || role === 'accountant';
  const canTtn = role === 'admin' || role === 'warehouse';
  const canQueue = role === 'admin' || role === 'warehouse';
  const productEditLimited = role === 'accountant';

  useEffect(() => {
    if (canProducts) { loadProducts(); loadCategories(); }
    if (canOrders) loadOrders();
    if (canUsers) loadUsers();
  }, []);

  const loadProducts = () => api.get('/products').then((r) => setProducts(r.data));
  const loadOrders = () => api.get('/orders').then((r) => setOrders(r.data));
  const loadCategories = () => api.get('/categories?all=1').then((r) => setCategories(r.data));
  const loadUsers = () => api.get('/auth/users').then((r) => setUsers(r.data)).catch(() => {});

  const handleDeleteProduct = async (id) => {
    if (!confirm('видалити?')) return;
    try { await api.delete(`/products/${id}`); toast.success('видалено'); loadProducts(); }
    catch { toast.error('помилка'); }
  };

  const handleStatusChange = async (orderId, field, value) => {
    if (field === 'status' && !canOrderStatus) {
      toast.error('Недостатньо прав для зміни статусу замовлення');
      return;
    }
    if (field === 'paymentStatus' && !canPaymentStatus) {
      toast.error('Недостатньо прав для зміни статусу оплати');
      return;
    }
    try {
      await api.put(`/orders/${orderId}`, { [field]: value });
      toast.success('оновлено ✓');
      loadOrders();
    } catch (err) {
      toast.error(err.response?.data?.error || 'помилка');
    }
  };

  const ORDER_STATUS_LABELS = {
    new: 'нове',
    processing: 'в обробці',
    shipped: 'відправлено',
    delivered: 'доставлено',
    cancelled: 'скасовано',
  };
  const PAYMENT_STATUS_LABELS = {
    pending: 'очікує',
    paid: 'оплачено',
    failed: 'відхилено',
    refunded: 'повернено',
  };

  const [ttnModal, setTtnModal] = useState(null);
  const [ttnForm, setTtnForm] = useState({ weight: '0.5', description: 'Спортивна атрибутика ФК Хіт', seatsAmount: '1' });
  const [ttnLoading, setTtnLoading] = useState(false);
  const [senderCityQuery, setSenderCityQuery] = useState('');
  const [senderCities, setSenderCities] = useState([]);
  const [senderCity, setSenderCity] = useState(null);
  const [showSenderCities, setShowSenderCities] = useState(false);
  const [senderWhQuery, setSenderWhQuery] = useState('');
  const [senderWarehouses, setSenderWarehouses] = useState([]);
  const [senderWarehouse, setSenderWarehouse] = useState(null);
  const [showSenderWh, setShowSenderWh] = useState(false);
  const senderCityRef = useRef(null);
  const senderWhRef = useRef(null);
  const [manualTtn, setManualTtn] = useState({});
  const [trackingInfo, setTrackingInfo] = useState({});

  const openTtnModal = async (order) => {
    setTtnModal(order);
    setTtnForm({ weight: '0.5', description: `Замовлення ${order.orderNumber}`, seatsAmount: '1' });
    setSenderCities([]);
    setSenderWarehouses([]);
    setShowSenderCities(false);
    setShowSenderWh(false);
    try {
      const res = await api.get('/novaposhta/sender-default');
      const d = res.data || {};
      if (d.cityRef) {
        setSenderCity({ ref: d.cityRef, name: d.cityName || 'Місто відправлення' });
        setSenderCityQuery(d.cityName || '');
      } else {
        setSenderCity(null);
        setSenderCityQuery('');
      }
      if (d.warehouseRef) {
        setSenderWarehouse({ ref: d.warehouseRef, description: d.warehouseDescription || 'Відділення' });
        setSenderWhQuery(d.warehouseDescription || '');
      } else {
        setSenderWarehouse(null);
        setSenderWhQuery('');
      }
    } catch {
      setSenderCity(null);
      setSenderCityQuery('');
      setSenderWarehouse(null);
      setSenderWhQuery('');
    }
  };

  const searchSenderCities = useCallback(async (q) => {
    if (q.length < 2) { setSenderCities([]); return; }
    try {
      const res = await api.get(`/novaposhta/cities?q=${encodeURIComponent(q)}`);
      setSenderCities(res.data);
    } catch { setSenderCities([]); }
  }, []);

  useEffect(() => {
    if (!ttnModal) return;
    const timer = setTimeout(() => {
      if (senderCityQuery.length >= 2 && !senderCity) {
        searchSenderCities(senderCityQuery);
        setShowSenderCities(true);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [senderCityQuery, senderCity, searchSenderCities, ttnModal]);

  const searchSenderWarehouses = useCallback(async (cityRef, q) => {
    if (!cityRef) return;
    try {
      const params = new URLSearchParams({ cityRef });
      if (q) params.set('q', q);
      const res = await api.get(`/novaposhta/warehouses?${params}`);
      setSenderWarehouses(res.data);
    } catch { setSenderWarehouses([]); }
  }, []);

  useEffect(() => {
    if (!ttnModal || !senderCity) return;
    const timer = setTimeout(() => {
      searchSenderWarehouses(senderCity.ref, senderWhQuery);
      if (!senderWarehouse) setShowSenderWh(true);
    }, 300);
    return () => clearTimeout(timer);
  }, [senderCity, senderWhQuery, searchSenderWarehouses, ttnModal, senderWarehouse]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (senderCityRef.current && !senderCityRef.current.contains(e.target)) setShowSenderCities(false);
      if (senderWhRef.current && !senderWhRef.current.contains(e.target)) setShowSenderWh(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleCreateTTN = async (order) => {
    if (!senderCity || !senderWarehouse) {
      toast.error('Оберіть місто та відділення відправлення');
      return;
    }
    setTtnLoading(true);
    try {
      const res = await api.post('/novaposhta/create-ttn', {
        orderId: order.id,
        recipientCityRef: order.deliveryCityRef,
        recipientWarehouseRef: order.deliveryWarehouseRef,
        recipientName: order.customerName,
        recipientPhone: order.customerPhone,
        weight: ttnForm.weight || '0.5',
        cost: String(order.total),
        description: ttnForm.description || `Замовлення ${order.orderNumber}`,
        seatsAmount: ttnForm.seatsAmount || '1',
        senderCityRef: senderCity.ref,
        senderWarehouseRef: senderWarehouse.ref,
      });
      if (res.data.ttnNumber) {
        await api.put(`/orders/${order.id}`, { ttnNumber: res.data.ttnNumber, status: 'shipped' });
        toast.success(`ТТН створено: ${res.data.ttnNumber}`);
        setTtnModal(null);
        loadOrders();
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Помилка створення ТТН');
    } finally { setTtnLoading(false); }
  };

  const handleManualTTN = async (orderId) => {
    const ttn = manualTtn[orderId];
    if (!ttn || ttn.trim().length < 10) { toast.error('Вкажіть коректний номер ТТН'); return; }
    try {
      await api.put(`/orders/${orderId}`, { ttnNumber: ttn.trim(), status: 'shipped' });
      toast.success('ТТН збережено');
      setManualTtn({ ...manualTtn, [orderId]: '' });
      loadOrders();
    } catch { toast.error('Помилка збереження ТТН'); }
  };

  const handleDeleteTTN = async (order) => {
    if (!confirm(`Видалити ТТН ${order.ttnNumber}? Накладну буде видалено з Нової Пошти.`)) return;
    try {
      await api.post('/novaposhta/delete-ttn', { ttnNumber: order.ttnNumber, orderId: order.id });
      await api.put(`/orders/${order.id}`, { ttnNumber: '', status: 'processing' });
      toast.success('ТТН видалено');
      setTrackingInfo((prev) => { const copy = { ...prev }; delete copy[order.id]; return copy; });
      loadOrders();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Помилка видалення ТТН');
    }
  };

  const handleDeleteOrder = async (order) => {
    if (!confirm(`Видалити замовлення ${order.orderNumber}? Цю дію неможливо скасувати.`)) return;
    try {
      if (order.ttnNumber) {
        try {
          await api.post('/novaposhta/delete-ttn', { ttnNumber: order.ttnNumber, orderId: order.id });
        } catch {}
      }
      await api.delete(`/orders/${order.id}`);
      toast.success('Замовлення видалено');
      setTrackingInfo((prev) => { const copy = { ...prev }; delete copy[order.id]; return copy; });
      loadOrders();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Помилка видалення замовлення');
    }
  };

  const handleRecreateTTN = async (order) => {
    if (!confirm(`Перестворити ТТН для ${order.orderNumber}? Стара буде видалена.`)) return;
    try {
      await api.post('/novaposhta/delete-ttn', { ttnNumber: order.ttnNumber, orderId: order.id });
    } catch {}
    await api.put(`/orders/${order.id}`, { ttnNumber: '', status: 'processing' });
    setTrackingInfo((prev) => { const copy = { ...prev }; delete copy[order.id]; return copy; });
    loadOrders();
    const updatedOrder = { ...order, ttnNumber: null };
    openTtnModal(updatedOrder);
  };

  const handleTrackTTN = async (ttn, orderId) => {
    try {
      const res = await api.get(`/novaposhta/tracking?ttn=${ttn}`);
      setTrackingInfo({ ...trackingInfo, [orderId]: res.data });
    } catch { toast.error('Помилка відстеження'); }
  };

  const pillClass = (active) => `flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-medium transition-all ${
    active
      ? 'bg-hit-yellow text-[#0a0e1a]'
      : 'bg-gray-100 dark:bg-white/5 text-gray-500 dark:text-white/50 border border-gray-200 dark:border-white/10 hover:border-gray-300 dark:hover:border-white/30'
  }`;

  const paidNewOrders = orders.filter((o) => o.paymentStatus === 'paid' && o.status === 'new');
  const paidProcessingOrders = orders.filter((o) => o.paymentStatus === 'paid' && o.status === 'processing');

  const getFilteredOrders = () => {
    let list = orders;
    if (orderPresetFilter === 'paid_new') list = paidNewOrders;
    else if (orderPresetFilter === 'paid_processing') list = paidProcessingOrders;
    else {
      if (canOrderStatus && orderStatusFilter.length) {
        list = list.filter((o) => orderStatusFilter.includes(o.status));
      }
      if (canPaymentStatus && orderPaymentFilter.length) {
        list = list.filter((o) => orderPaymentFilter.includes(o.paymentStatus));
      }
    }
    const q = orderSearch.trim().toLowerCase();
    if (q) {
      list = list.filter((o) => String(o.orderNumber || '').toLowerCase().includes(q));
    }
    return list;
  };

  const selectPreset = (preset) => {
    setOrderPresetFilter((prev) => (prev === preset ? '' : preset));
    setOrderStatusFilter([]);
    setOrderPaymentFilter([]);
  };

  const toggleStatusFilter = (key) => {
    setOrderPresetFilter('');
    setOrderStatusFilter((prev) => (
      prev.includes(key) ? prev.filter((s) => s !== key) : [...prev, key]
    ));
  };

  const togglePaymentFilter = (key) => {
    setOrderPresetFilter('');
    setOrderPaymentFilter((prev) => (
      prev.includes(key) ? prev.filter((s) => s !== key) : [...prev, key]
    ));
  };

  const clearOrderFilters = () => {
    setOrderStatusFilter([]);
    setOrderPaymentFilter([]);
    setOrderPresetFilter('');
    setOrderSearch('');
  };

  const hasActiveOrderFilters = !!(
    orderStatusFilter.length
    || orderPaymentFilter.length
    || orderPresetFilter
    || orderSearch.trim()
  );

  const exportOrdersCsv = async (params = {}) => {
    setExportingOrders(true);
    try {
      const res = await api.get('/orders/export', { params, responseType: 'blob' });
      const blob = new Blob([res.data], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const suffix = params.preset || 'orders';
      a.download = `hitshop-shipping-${suffix}-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('CSV завантажено');
    } catch {
      toast.error('Помилка експорту');
    } finally {
      setExportingOrders(false);
    }
  };

  const exportCurrentOrdersFilter = () => {
    if (orderPresetFilter) return exportOrdersCsv({ preset: orderPresetFilter });
    const params = {};
    if (canOrderStatus && orderStatusFilter.length) params.status = orderStatusFilter.join(',');
    if (canPaymentStatus && orderPaymentFilter.length) params.paymentStatus = orderPaymentFilter.join(',');
    return exportOrdersCsv(params);
  };

  const renderOrderCard = (order) => (
    <div key={order.id} className="bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-2xl p-5">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-3">
        <div>
          <h3 className="font-heading font-semibold text-gray-900 dark:text-white text-sm">{order.orderNumber}</h3>
          <p className="text-gray-500 dark:text-white/50 text-xs mt-0.5">{order.customerName} • {order.customerPhone}{order.customerEmail ? ` • ${order.customerEmail}` : ''}</p>
          {order.deliveryAddress && <p className="text-gray-400 dark:text-white/30 text-xs mt-0.5">📦 {order.deliveryAddress}</p>}
        </div>
        <div className="text-right">
          <p className="font-heading font-bold text-hit-blue dark:text-hit-yellow">{Number(order.total).toLocaleString()} ₴</p>
          <p className="text-gray-400 dark:text-white/30 text-[10px] mt-0.5">{new Date(order.createdAt).toLocaleDateString('uk-UA')}</p>
          {role === 'admin' && (
            <button
              onClick={() => handleDeleteOrder(order)}
              className="mt-2 inline-flex items-center gap-1 text-[10px] text-red-500 hover:text-red-600 transition-colors"
              title="Видалити замовлення"
            >
              <FiTrash2 size={11} /> видалити замовлення
            </button>
          )}
        </div>
      </div>
      {order.items?.length > 0 && (
        <div className="mb-3 space-y-1">
          {order.items.map((item, i) => {
            const unitPrice = Number(item.price) || 0;
            const lineTotal = unitPrice * (Number(item.quantity) || 0);
            return (
              <div key={i} className="flex items-start justify-between gap-3 text-xs">
                <p className="text-gray-500 dark:text-white/50 min-w-0">
                  {item.Product?.name} {item.size && `(${item.size})`}
                  {item.printNumber && ` №${item.printNumber}`}
                  {item.printName && ` «${item.printName}»`}
                  {' '}× {item.quantity}
                  <span className="text-gray-400 dark:text-white/30"> · {unitPrice.toLocaleString('uk-UA')} ₴</span>
                </p>
                <span className="text-gray-900 dark:text-white font-medium flex-shrink-0">
                  {lineTotal.toLocaleString('uk-UA')} ₴
                </span>
              </div>
            );
          })}
        </div>
      )}
      <div className="flex flex-wrap gap-3 pt-3 border-t border-gray-200 dark:border-white/5 items-center">
        {canOrderStatus ? (
          <select value={order.status} onChange={(e) => handleStatusChange(order.id, 'status', e.target.value)}
            className="bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-lg px-3 py-1.5 text-gray-900 dark:text-white text-xs focus:border-hit-blue dark:focus:border-hit-yellow/50 focus:outline-none">
            <option value="new">нове</option>
            <option value="processing">в обробці</option>
            <option value="shipped">відправлено</option>
            <option value="delivered">доставлено</option>
            <option value="cancelled">скасовано</option>
          </select>
        ) : (
          <span className="bg-gray-100 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-lg px-3 py-1.5 text-gray-500 dark:text-white/50 text-xs">
            статус: {ORDER_STATUS_LABELS[order.status] || order.status}
          </span>
        )}
        {canPaymentStatus ? (
          <select value={order.paymentStatus} onChange={(e) => handleStatusChange(order.id, 'paymentStatus', e.target.value)}
            className="bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-lg px-3 py-1.5 text-gray-900 dark:text-white text-xs focus:border-hit-blue dark:focus:border-hit-yellow/50 focus:outline-none">
            <option value="pending">очікує</option>
            <option value="paid">оплачено</option>
            <option value="failed">відхилено</option>
            <option value="refunded">повернено</option>
          </select>
        ) : (
          <span className="bg-gray-100 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-lg px-3 py-1.5 text-gray-500 dark:text-white/50 text-xs">
            оплата: {PAYMENT_STATUS_LABELS[order.paymentStatus] || order.paymentStatus}
          </span>
        )}
        {canOrderStatus && order.paymentStatus === 'paid' && order.status === 'new' && (
          <button
            type="button"
            onClick={() => handleStatusChange(order.id, 'status', 'processing')}
            className="text-xs bg-hit-yellow text-[#0a0e1a] font-medium px-3 py-1.5 rounded-lg hover:opacity-90 transition-opacity"
          >
            взяти в обробку
          </button>
        )}
      </div>

      {(canTtn || order.ttnNumber) && (
      <div className="mt-3 pt-3 border-t border-gray-200 dark:border-white/5">
        {order.ttnNumber ? (
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-gray-400 dark:text-white/40 text-xs">ТТН:</span>
              <a
                href={`https://novaposhta.ua/tracking/?cargo_number=${order.ttnNumber}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-hit-blue dark:text-hit-yellow text-xs font-medium hover:underline"
              >
                {order.ttnNumber}
              </a>
              {canTtn && (
                <>
                  <button onClick={() => handleTrackTTN(order.ttnNumber, order.id)}
                    className="text-[10px] bg-gray-100 dark:bg-white/10 text-gray-500 dark:text-white/50 px-2 py-0.5 rounded hover:bg-gray-200 dark:hover:bg-white/20 transition-colors">
                    статус
                  </button>
                  {order.deliveryCityRef && order.deliveryWarehouseRef && (
                    <button onClick={() => handleRecreateTTN(order)}
                      className="text-[10px] bg-yellow-100 dark:bg-yellow-500/20 text-yellow-700 dark:text-yellow-400 px-2 py-0.5 rounded hover:bg-yellow-200 dark:hover:bg-yellow-500/30 transition-colors">
                      перестворити
                    </button>
                  )}
                  <button onClick={() => handleDeleteTTN(order)}
                    className="text-[10px] bg-red-100 dark:bg-red-500/20 text-red-600 dark:text-red-400 px-2 py-0.5 rounded hover:bg-red-200 dark:hover:bg-red-500/30 transition-colors">
                    видалити
                  </button>
                </>
              )}
            </div>
            {trackingInfo[order.id] && (
              <p className="text-green-600 dark:text-green-400 text-[11px]">
                {trackingInfo[order.id].status}
                {trackingInfo[order.id].scheduledDeliveryDate && ` • очік: ${trackingInfo[order.id].scheduledDeliveryDate}`}
              </p>
            )}
          </div>
        ) : canTtn && order.deliveryCityRef && order.deliveryWarehouseRef ? (
          <div className="space-y-2">
            <button
              onClick={() => openTtnModal(order)}
              className="text-xs bg-green-500 hover:bg-green-600 text-white px-3 py-1.5 rounded-lg transition-colors"
            >
              📦 Створити ТТН через НП
            </button>
            <div className="flex items-center gap-1.5">
              <input type="text" placeholder="або вставте ТТН вручну" value={manualTtn[order.id] || ''}
                onChange={(e) => setManualTtn({ ...manualTtn, [order.id]: e.target.value })}
                className="flex-1 bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-lg px-2 py-1 text-xs text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-white/30 focus:border-hit-gold focus:outline-none" />
              <button onClick={() => handleManualTTN(order.id)} className="text-xs bg-gray-200 dark:bg-white/10 text-gray-700 dark:text-white/70 px-2 py-1 rounded-lg hover:bg-gray-300 dark:hover:bg-white/20 transition-colors">зберегти</button>
            </div>
          </div>
        ) : canTtn ? (
          <div className="space-y-2">
            <p className="text-gray-300 dark:text-white/20 text-[10px]">НП ref-и відсутні (ручне замовлення)</p>
            <div className="flex items-center gap-1.5">
              <input type="text" placeholder="вставте ТТН вручну" value={manualTtn[order.id] || ''}
                onChange={(e) => setManualTtn({ ...manualTtn, [order.id]: e.target.value })}
                className="flex-1 bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-lg px-2 py-1 text-xs text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-white/30 focus:border-hit-gold focus:outline-none" />
              <button onClick={() => handleManualTTN(order.id)} className="text-xs bg-gray-200 dark:bg-white/10 text-gray-700 dark:text-white/70 px-2 py-1 rounded-lg hover:bg-gray-300 dark:hover:bg-white/20 transition-colors">зберегти</button>
            </div>
          </div>
        ) : null}
      </div>
      )}
    </div>
  );

  return (
    <div className="pt-24 max-w-6xl mx-auto px-4 pb-16">
      <Seo title="Адмін-панель" description="Адмін-панель магазину ФК ХІТ." noindex path="/admin" />
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-3">
          <img src="/hit-logo.png" alt="" className="w-7 h-8 object-contain" />
          <div>
            <h1 className="font-heading font-bold text-xl text-gray-900 dark:text-white">admin</h1>
            <span className="text-xs text-gray-400 dark:text-white/40">{admin?.username} — {ROLE_LABELS[role] || role}</span>
          </div>
        </div>
        <button onClick={logout} className="text-gray-400 dark:text-white/40 hover:text-red-400 transition-colors text-xs flex items-center gap-1.5">
          <FiLogOut size={14} /> вийти
        </button>
      </div>

      <div className="flex gap-2 mb-8 flex-wrap">
        {canProducts && (
          <button onClick={() => setTab('products')} className={pillClass(tab === 'products')}>
            <FiPackage size={13} /> товари ({products.length})
          </button>
        )}
        {canOrders && (
          <button onClick={() => setTab('orders')} className={pillClass(tab === 'orders')}>
            <FiShoppingBag size={13} /> замовлення ({orders.length})
          </button>
        )}
        {canQueue && (
          <button onClick={() => setTab('queue')} className={pillClass(tab === 'queue')}>
            <FiClock size={13} /> черга ({paidNewOrders.length + paidProcessingOrders.length})
          </button>
        )}
        {canAnalytics && (
          <button onClick={() => setTab('analytics')} className={pillClass(tab === 'analytics')}>
            <FiBarChart2 size={13} /> аналітика
          </button>
        )}
        {canPayment && (
          <button onClick={() => setTab('payment')} className={pillClass(tab === 'payment')}>
            <FiCreditCard size={13} /> налаштування
          </button>
        )}
        {canUsers && (
          <button onClick={() => setTab('users')} className={pillClass(tab === 'users')}>
            <FiUsers size={13} /> адміни ({users.length})
          </button>
        )}
        {canUsers && (
          <button onClick={() => setTab('customers')} className={pillClass(tab === 'customers')}>
            <FiUsers size={13} /> клієнти
          </button>
        )}
        {canUsers && (
          <button onClick={() => setTab('logs')} className={pillClass(tab === 'logs')}>
            <FiFileText size={13} /> журнал
          </button>
        )}
      </div>

      {tab === 'products' && canProducts && (
        <div>
          <div className="flex justify-between items-center mb-5">
            <p className="text-gray-400 dark:text-white/40 text-xs">
              {products.length} товарів
              {productEditLimited && <span className="ml-2">· назва, розміри, наявність; можна створювати</span>}
            </p>
            {canCreateProduct && (
              <button onClick={() => { setEditingProduct(null); setShowForm(true); }} className="btn-primary flex items-center gap-1.5 text-xs">
                <FiPlus size={13} /> додати
              </button>
            )}
          </div>

          {showForm && (
            <ProductForm
              product={editingProduct}
              categories={categories}
              limited={productEditLimited}
              onClose={() => { setShowForm(false); setEditingProduct(null); }}
              onSaved={() => { setShowForm(false); setEditingProduct(null); loadProducts(); }}
            />
          )}

          <div className="space-y-2">
            {products.map((product) => (
              <div key={product.id} className="bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl p-3 flex items-center gap-3">
                <div className="w-12 h-12 bg-gray-100 dark:bg-white/5 rounded-lg overflow-hidden flex-shrink-0 flex items-center justify-center">
                  {product.image ? (
                    <img src={getImageUrl(product.image)} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <img src="/hit-logo.png" alt="" className="w-6 h-7 object-contain opacity-20" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="text-gray-900 dark:text-white text-sm font-medium truncate">{product.name}</h3>
                  <p className="text-gray-400 dark:text-white/40 text-xs">
                    {product.Category?.name} • гість {Number(product.price).toLocaleString()} ₴
                    {product.memberPrice != null && product.memberPrice !== '' && (
                      <> / учасн. {Number(product.memberPrice).toLocaleString()} ₴</>
                    )}
                    {' '}• {product.stock} шт
                    {product.sizes && Object.keys(product.sizes).length > 0 && (
                      <span className="ml-1 text-gray-300 dark:text-white/25">
                        ({Object.entries(product.sizes).map(([s, q]) => `${s}:${q}`).join(', ')})
                      </span>
                    )}
                  </p>
                </div>
                <div className="flex gap-1">
                  <button onClick={() => { setEditingProduct(product); setShowForm(true); }} className="w-7 h-7 rounded-lg bg-gray-100 dark:bg-white/5 flex items-center justify-center text-gray-400 dark:text-white/40 hover:text-hit-blue dark:hover:text-hit-yellow transition-colors">
                    <FiEdit2 size={12} />
                  </button>
                  {(role === 'admin' || role === 'accountant') && (
                    <button onClick={() => handleDeleteProduct(product.id)} className="w-7 h-7 rounded-lg bg-gray-100 dark:bg-white/5 flex items-center justify-center text-gray-400 dark:text-white/40 hover:text-red-400 transition-colors">
                      <FiTrash2 size={12} />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'orders' && canOrders && (
        <div>
          <div className="mb-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex-1 min-w-[200px] max-w-sm">
                <p className="text-gray-400 dark:text-white/40 text-[10px] uppercase tracking-wider mb-2">Пошук</p>
                <input
                  type="text"
                  value={orderSearch}
                  onChange={(e) => setOrderSearch(e.target.value)}
                  placeholder="код замовлення"
                  className="w-full bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl px-3 py-2 text-gray-900 dark:text-white text-xs placeholder-gray-400 dark:placeholder-white/30 focus:border-hit-blue dark:focus:border-hit-yellow/50 focus:outline-none"
                />
              </div>
              {canQueue && (
                <button
                  type="button"
                  onClick={exportCurrentOrdersFilter}
                  disabled={exportingOrders}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-medium bg-green-100 text-green-700 dark:bg-green-500/20 dark:text-green-400 hover:bg-green-200 dark:hover:bg-green-500/30 transition-all disabled:opacity-50 self-end"
                >
                  <FiDownload size={12} /> {exportingOrders ? '...' : 'CSV для відправки'}
                </button>
              )}
            </div>

            {canQueue && (
              <div>
                <p className="text-gray-400 dark:text-white/40 text-[10px] uppercase tracking-wider mb-2">Швидкий фільтр</p>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { key: 'paid_new', label: `оплачені нові (${paidNewOrders.length})` },
                    { key: 'paid_processing', label: `оплачені в обробці (${paidProcessingOrders.length})` },
                  ].map(({ key, label }) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => selectPreset(key)}
                      className={`px-3 py-1.5 rounded-full text-[11px] font-medium transition-all border ${
                        orderPresetFilter === key
                          ? 'bg-green-500 text-white border-green-500'
                          : 'bg-green-50 dark:bg-green-500/10 text-green-700 dark:text-green-400 border-green-200 dark:border-green-500/20 hover:border-green-400'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {canOrderStatus && (
              <div>
                <p className="text-gray-400 dark:text-white/40 text-[10px] uppercase tracking-wider mb-2">Статус замовлення</p>
                <div className="flex flex-wrap gap-1.5">
                  {Object.entries(ORDER_STATUS_LABELS).map(([key, label]) => {
                    const active = !orderPresetFilter && orderStatusFilter.includes(key);
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => toggleStatusFilter(key)}
                        className={`px-3 py-1.5 rounded-full text-[11px] font-medium transition-all border ${
                          active
                            ? 'bg-hit-yellow text-[#0a0e1a] border-hit-yellow'
                            : 'bg-gray-100 dark:bg-white/5 text-gray-500 dark:text-white/50 border-gray-200 dark:border-white/10 hover:border-gray-300 dark:hover:border-white/20'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {canPaymentStatus && (
              <div>
                <p className="text-gray-400 dark:text-white/40 text-[10px] uppercase tracking-wider mb-2">Статус оплати</p>
                <div className="flex flex-wrap gap-1.5">
                  {Object.entries(PAYMENT_STATUS_LABELS).map(([key, label]) => {
                    const active = !orderPresetFilter && orderPaymentFilter.includes(key);
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => togglePaymentFilter(key)}
                        className={`px-3 py-1.5 rounded-full text-[11px] font-medium transition-all border ${
                          active
                            ? 'bg-hit-yellow text-[#0a0e1a] border-hit-yellow'
                            : 'bg-gray-100 dark:bg-white/5 text-gray-500 dark:text-white/50 border-gray-200 dark:border-white/10 hover:border-gray-300 dark:hover:border-white/20'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {hasActiveOrderFilters && (
              <button
                type="button"
                onClick={clearOrderFilters}
                className="px-3 py-1.5 rounded-full text-[11px] font-medium text-gray-400 dark:text-white/40 hover:text-gray-600 dark:hover:text-white/70 transition-colors"
              >
                скинути фільтри
              </button>
            )}
          </div>
          {(() => {
            const filteredOrders = getFilteredOrders();
            if (orders.length === 0) {
              return <p className="text-gray-400 dark:text-white/40 text-sm text-center py-10">замовлень немає</p>;
            }
            if (filteredOrders.length === 0) {
              return <p className="text-gray-400 dark:text-white/40 text-sm text-center py-10">немає замовлень за обраним фільтром</p>;
            }
            return <div className="space-y-3">{filteredOrders.map(renderOrderCard)}</div>;
          })()}
        </div>
      )}

      {tab === 'queue' && canQueue && (
        <div className="space-y-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-gray-400 dark:text-white/40 text-xs">
              Оплачені замовлення для комплектації та відправки
            </p>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => exportOrdersCsv({ preset: 'paid_new' })}
                disabled={exportingOrders || paidNewOrders.length === 0}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-medium bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300 hover:bg-amber-200 dark:hover:bg-amber-500/30 transition-all disabled:opacity-50"
              >
                <FiDownload size={12} /> CSV нові
              </button>
              <button
                type="button"
                onClick={() => exportOrdersCsv({ preset: 'paid_processing' })}
                disabled={exportingOrders || paidProcessingOrders.length === 0}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-medium bg-blue-100 text-blue-800 dark:bg-blue-500/20 dark:text-blue-300 hover:bg-blue-200 dark:hover:bg-blue-500/30 transition-all disabled:opacity-50"
              >
                <FiDownload size={12} /> CSV в обробці
              </button>
              <button
                type="button"
                onClick={() => exportOrdersCsv({ preset: 'queue' })}
                disabled={exportingOrders || (paidNewOrders.length + paidProcessingOrders.length) === 0}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-medium bg-green-100 text-green-700 dark:bg-green-500/20 dark:text-green-400 hover:bg-green-200 dark:hover:bg-green-500/30 transition-all disabled:opacity-50"
              >
                <FiDownload size={12} /> {exportingOrders ? '...' : 'CSV уся черга'}
              </button>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/20 rounded-2xl p-4">
              <p className="text-amber-700 dark:text-amber-300 text-[10px] uppercase tracking-wider mb-1">Оплачені нові</p>
              <p className="font-heading font-bold text-2xl text-amber-800 dark:text-amber-200">{paidNewOrders.length}</p>
              <p className="text-amber-600/70 dark:text-amber-300/50 text-[10px] mt-0.5">ще не взяті в обробку</p>
            </div>
            <div className="bg-blue-50 dark:bg-blue-500/10 border border-blue-200 dark:border-blue-500/20 rounded-2xl p-4">
              <p className="text-blue-700 dark:text-blue-300 text-[10px] uppercase tracking-wider mb-1">Оплачені в обробці</p>
              <p className="font-heading font-bold text-2xl text-blue-800 dark:text-blue-200">{paidProcessingOrders.length}</p>
              <p className="text-blue-600/70 dark:text-blue-300/50 text-[10px] mt-0.5">чекають відправки</p>
            </div>
          </div>

          <section>
            <h2 className="font-heading font-semibold text-gray-900 dark:text-white text-sm mb-3">
              Оплачені — ще не в обробці
              <span className="ml-2 text-gray-400 dark:text-white/40 font-normal">({paidNewOrders.length})</span>
            </h2>
            {paidNewOrders.length === 0 ? (
              <p className="text-gray-400 dark:text-white/40 text-sm py-6 text-center border border-dashed border-gray-200 dark:border-white/10 rounded-2xl">
                немає оплачених нових замовлень
              </p>
            ) : (
              <div className="space-y-3">{paidNewOrders.map(renderOrderCard)}</div>
            )}
          </section>

          <section>
            <h2 className="font-heading font-semibold text-gray-900 dark:text-white text-sm mb-3">
              Оплачені — в обробці
              <span className="ml-2 text-gray-400 dark:text-white/40 font-normal">({paidProcessingOrders.length})</span>
            </h2>
            {paidProcessingOrders.length === 0 ? (
              <p className="text-gray-400 dark:text-white/40 text-sm py-6 text-center border border-dashed border-gray-200 dark:border-white/10 rounded-2xl">
                немає оплачених замовлень в обробці
              </p>
            ) : (
              <div className="space-y-3">{paidProcessingOrders.map(renderOrderCard)}</div>
            )}
          </section>
        </div>
      )}

      {tab === 'users' && canUsers && <UsersPanel users={users} onReload={loadUsers} />}
      {tab === 'customers' && canUsers && <CustomersPanel />}
      {tab === 'logs' && canUsers && <AuditLogsPanel />}
      {tab === 'analytics' && canAnalytics && <AnalyticsPanel role={role} />}
      {tab === 'payment' && canPayment && (
        <div className="space-y-6">
          <PaymentSettingsPanel />
          {canUsers && <ContactSettingsPanel />}
          {canUsers && <SocialSettingsPanel />}
        </div>
      )}

      {/* TTN creation modal */}
      {ttnModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={() => setTtnModal(null)}>
          <div className="bg-white dark:bg-hit-blue border border-gray-200 dark:border-white/10 rounded-2xl p-6 max-w-md w-full max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-heading font-bold text-gray-900 dark:text-white text-sm mb-1">Створити ТТН</h3>
            <p className="text-gray-400 dark:text-white/40 text-xs mb-4">
              {ttnModal.orderNumber} — {ttnModal.customerName} • {ttnModal.deliveryAddress}
            </p>
            <div className="space-y-3">
              <div>
                <label className="text-gray-500 dark:text-white/50 text-[10px] uppercase tracking-wider mb-1 block">Місто відправлення</label>
                <div className="relative" ref={senderCityRef}>
                  <input
                    type="text"
                    value={senderCityQuery}
                    onChange={(e) => { setSenderCityQuery(e.target.value); setSenderCity(null); setSenderWarehouse(null); setSenderWhQuery(''); }}
                    onFocus={() => { if (senderCities.length > 0) setShowSenderCities(true); }}
                    className="w-full bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-lg px-3 py-2 text-sm text-gray-900 dark:text-white focus:border-hit-gold focus:outline-none"
                    placeholder="Почніть вводити місто..."
                  />
                  {showSenderCities && senderCities.length > 0 && (
                    <div className="absolute z-50 top-full left-0 right-0 mt-1 bg-white dark:bg-hit-blue border border-gray-200 dark:border-white/10 rounded-xl shadow-lg max-h-40 overflow-y-auto">
                      {senderCities.map((city) => (
                        <button
                          key={city.ref}
                          type="button"
                          onClick={() => {
                            setSenderCity(city);
                            setSenderCityQuery(city.name);
                            setShowSenderCities(false);
                            setSenderWarehouse(null);
                            setSenderWhQuery('');
                            setSenderWarehouses([]);
                            searchSenderWarehouses(city.ref, '');
                          }}
                          className="w-full text-left px-3 py-2 text-xs text-gray-900 dark:text-white hover:bg-hit-gold/10"
                        >
                          {city.name}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
              <div>
                <label className="text-gray-500 dark:text-white/50 text-[10px] uppercase tracking-wider mb-1 block">Відділення відправлення</label>
                <div className="relative" ref={senderWhRef}>
                  <input
                    type="text"
                    value={senderWhQuery}
                    onChange={(e) => { setSenderWhQuery(e.target.value); setSenderWarehouse(null); }}
                    onFocus={() => { if (senderWarehouses.length > 0) setShowSenderWh(true); }}
                    disabled={!senderCity}
                    className={`w-full bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-lg px-3 py-2 text-sm text-gray-900 dark:text-white focus:border-hit-gold focus:outline-none ${!senderCity ? 'opacity-50' : ''}`}
                    placeholder={senderCity ? 'Оберіть відділення...' : 'Спочатку оберіть місто'}
                  />
                  {showSenderWh && senderWarehouses.length > 0 && (
                    <div className="absolute z-50 top-full left-0 right-0 mt-1 bg-white dark:bg-hit-blue border border-gray-200 dark:border-white/10 rounded-xl shadow-lg max-h-40 overflow-y-auto">
                      {senderWarehouses.map((wh) => (
                        <button
                          key={wh.ref}
                          type="button"
                          onClick={() => {
                            setSenderWarehouse(wh);
                            setSenderWhQuery(wh.description);
                            setShowSenderWh(false);
                          }}
                          className="w-full text-left px-3 py-2 text-xs text-gray-900 dark:text-white hover:bg-hit-gold/10"
                        >
                          {wh.description}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
              <div>
                <label className="text-gray-500 dark:text-white/50 text-[10px] uppercase tracking-wider mb-1 block">Вага (кг)</label>
                <input type="text" value={ttnForm.weight} onChange={(e) => setTtnForm({ ...ttnForm, weight: e.target.value })}
                  className="w-full bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-lg px-3 py-2 text-sm text-gray-900 dark:text-white focus:border-hit-gold focus:outline-none" />
              </div>
              <div>
                <label className="text-gray-500 dark:text-white/50 text-[10px] uppercase tracking-wider mb-1 block">Кількість місць</label>
                <input type="text" value={ttnForm.seatsAmount} onChange={(e) => setTtnForm({ ...ttnForm, seatsAmount: e.target.value })}
                  className="w-full bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-lg px-3 py-2 text-sm text-gray-900 dark:text-white focus:border-hit-gold focus:outline-none" />
              </div>
              <div>
                <label className="text-gray-500 dark:text-white/50 text-[10px] uppercase tracking-wider mb-1 block">Опис вмісту</label>
                <input type="text" value={ttnForm.description} onChange={(e) => setTtnForm({ ...ttnForm, description: e.target.value })}
                  className="w-full bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-lg px-3 py-2 text-sm text-gray-900 dark:text-white focus:border-hit-gold focus:outline-none" />
              </div>
              <div className="flex gap-2 pt-2">
                <button onClick={() => handleCreateTTN(ttnModal)} disabled={ttnLoading}
                  className="btn-primary text-xs flex-1 disabled:opacity-50">
                  {ttnLoading ? 'Створення...' : '📦 Створити накладну'}
                </button>
                <button onClick={() => setTtnModal(null)} className="btn-secondary text-xs">Скасувати</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function PaymentSettingsPanel() {
  const [form, setForm] = useState({ recipient: '', iban: '', edrpou: '' });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const inputClass = "w-full bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl px-4 py-2.5 text-gray-900 dark:text-white text-sm placeholder-gray-400 dark:placeholder-white/30 focus:border-hit-blue dark:focus:border-hit-yellow/50 focus:outline-none transition-all";

  useEffect(() => {
    api.get('/settings/payment')
      .then((res) => setForm({
        recipient: res.data.recipient || '',
        iban: res.data.iban || '',
        edrpou: res.data.edrpou || '',
      }))
      .catch(() => toast.error('Не вдалося завантажити реквізити'))
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.put('/settings/payment', form);
      setForm({
        recipient: res.data.recipient || '',
        iban: res.data.iban || '',
        edrpou: res.data.edrpou || '',
      });
      toast.success('Реквізити збережено');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Помилка збереження');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <p className="text-gray-400 dark:text-white/40 text-sm">Завантаження...</p>;
  }

  return (
    <div className="max-w-lg">
      <div className="bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-2xl p-5">
        <h2 className="font-heading font-semibold text-gray-900 dark:text-white text-sm mb-1">Реквізити для оплати</h2>
        <p className="text-gray-400 dark:text-white/40 text-xs mb-5">
          Відображаються на сторінці замовлення та в email-підтвердженні
        </p>
        <form onSubmit={handleSave} className="space-y-3">
          <div>
            <label className="block text-xs text-gray-500 dark:text-white/40 mb-1">Одержувач</label>
            <input
              type="text"
              value={form.recipient}
              onChange={(e) => setForm({ ...form, recipient: e.target.value })}
              required
              className={inputClass}
              placeholder="ГО ФК ХІТ"
            />
          </div>
          <div>
            <label className="block text-xs text-gray-500 dark:text-white/40 mb-1">IBAN</label>
            <input
              type="text"
              value={form.iban}
              onChange={(e) => setForm({ ...form, iban: e.target.value.toUpperCase() })}
              required
              className={`${inputClass} font-mono`}
              placeholder="UA333005280000026007455026872"
            />
          </div>
          <div>
            <label className="block text-xs text-gray-500 dark:text-white/40 mb-1">ЄДРПОУ</label>
            <input
              type="text"
              value={form.edrpou}
              onChange={(e) => setForm({ ...form, edrpou: e.target.value.replace(/\D/g, '') })}
              required
              className={inputClass}
              placeholder="40713730"
            />
          </div>
          <button type="submit" disabled={saving} className="btn-primary text-xs disabled:opacity-50 mt-2">
            {saving ? 'Збереження...' : 'Зберегти'}
          </button>
        </form>
      </div>
    </div>
  );
}

function ContactSettingsPanel() {
  const [form, setForm] = useState({ address: '', phone: '', email: '' });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const inputClass = "w-full bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl px-4 py-2.5 text-gray-900 dark:text-white text-sm placeholder-gray-400 dark:placeholder-white/30 focus:border-hit-blue dark:focus:border-hit-yellow/50 focus:outline-none transition-all";

  useEffect(() => {
    api.get('/settings/contacts')
      .then((res) => setForm({
        address: res.data.address || '',
        phone: res.data.phone || '',
        email: res.data.email || '',
      }))
      .catch(() => toast.error('Не вдалося завантажити контакти'))
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.put('/settings/contacts', form);
      setForm({
        address: res.data.address || '',
        phone: res.data.phone || '',
        email: res.data.email || '',
      });
      toast.success('Контакти збережено');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Помилка збереження');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <p className="text-gray-400 dark:text-white/40 text-sm">Завантаження...</p>;
  }

  return (
    <div className="max-w-lg">
      <div className="bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-2xl p-5">
        <h2 className="font-heading font-semibold text-gray-900 dark:text-white text-sm mb-1">Контакти</h2>
        <p className="text-gray-400 dark:text-white/40 text-xs mb-5">
          Адреса, телефон і email у футері сайту
        </p>
        <form onSubmit={handleSave} className="space-y-3">
          <div>
            <label className="block text-xs text-gray-500 dark:text-white/40 mb-1">Адреса</label>
            <input
              type="text"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className={inputClass}
              placeholder="Київ, вул. ..."
              required
            />
          </div>
          <div>
            <label className="block text-xs text-gray-500 dark:text-white/40 mb-1">Телефон</label>
            <input
              type="tel"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className={inputClass}
              placeholder="+38 (044) 517 60 68"
              required
            />
          </div>
          <div>
            <label className="block text-xs text-gray-500 dark:text-white/40 mb-1">Email</label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className={inputClass}
              placeholder="fc.hit.kyiv@ukr.net"
              required
            />
          </div>
          <button type="submit" disabled={saving} className="btn-primary text-xs disabled:opacity-50 mt-2">
            {saving ? 'Збереження...' : 'Зберегти'}
          </button>
        </form>
      </div>
    </div>
  );
}

function SocialSettingsPanel() {
  const [form, setForm] = useState({ instagram: '', telegram: '', facebook: '' });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const inputClass = "w-full bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl px-4 py-2.5 text-gray-900 dark:text-white text-sm placeholder-gray-400 dark:placeholder-white/30 focus:border-hit-blue dark:focus:border-hit-yellow/50 focus:outline-none transition-all";

  useEffect(() => {
    api.get('/settings/social')
      .then((res) => setForm({
        instagram: res.data.instagram || '',
        telegram: res.data.telegram || '',
        facebook: res.data.facebook || '',
      }))
      .catch(() => toast.error('Не вдалося завантажити соцмережі'))
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.put('/settings/social', form);
      setForm({
        instagram: res.data.instagram || '',
        telegram: res.data.telegram || '',
        facebook: res.data.facebook || '',
      });
      toast.success('Соцмережі збережено');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Помилка збереження');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <p className="text-gray-400 dark:text-white/40 text-sm">Завантаження...</p>;
  }

  return (
    <div className="max-w-lg">
      <div className="bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-2xl p-5">
        <h2 className="font-heading font-semibold text-gray-900 dark:text-white text-sm mb-1">Соцмережі</h2>
        <p className="text-gray-400 dark:text-white/40 text-xs mb-5">
          Посилання відображаються в хедері та футері сайту
        </p>
        <form onSubmit={handleSave} className="space-y-3">
          <div>
            <label className="block text-xs text-gray-500 dark:text-white/40 mb-1">Instagram</label>
            <input
              type="url"
              value={form.instagram}
              onChange={(e) => setForm({ ...form, instagram: e.target.value })}
              className={inputClass}
              placeholder="https://www.instagram.com/..."
            />
          </div>
          <div>
            <label className="block text-xs text-gray-500 dark:text-white/40 mb-1">Telegram</label>
            <input
              type="url"
              value={form.telegram}
              onChange={(e) => setForm({ ...form, telegram: e.target.value })}
              className={inputClass}
              placeholder="https://t.me/..."
            />
          </div>
          <div>
            <label className="block text-xs text-gray-500 dark:text-white/40 mb-1">Facebook</label>
            <input
              type="url"
              value={form.facebook}
              onChange={(e) => setForm({ ...form, facebook: e.target.value })}
              className={inputClass}
              placeholder="https://www.facebook.com/..."
            />
          </div>
          <button type="submit" disabled={saving} className="btn-primary text-xs disabled:opacity-50 mt-2">
            {saving ? 'Збереження...' : 'Зберегти'}
          </button>
        </form>
      </div>
    </div>
  );
}

function CustomersPanel() {
  const [customers, setCustomers] = useState([]);
  const [listLoading, setListLoading] = useState(true);
  const [expandedId, setExpandedId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [exporting, setExporting] = useState(false);
  const [filters, setFilters] = useState({
    productId: '',
    categoryId: '',
    productQ: '',
    status: '',
    paymentStatus: '',
    dateFrom: '',
    dateTo: '',
  });

  const ORDER_STATUS = {
    new: 'Нове',
    processing: 'В обробці',
    shipped: 'Відправлено',
    delivered: 'Доставлено',
    cancelled: 'Скасовано',
  };
  const PAYMENT_STATUS = {
    pending: 'Очікує оплати',
    paid: 'Оплачено',
    failed: 'Помилка оплати',
    refunded: 'Повернено',
  };
  const statusClass = {
    new: 'bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300',
    processing: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-500/20 dark:text-yellow-300',
    shipped: 'bg-purple-100 text-purple-700 dark:bg-purple-500/20 dark:text-purple-300',
    delivered: 'bg-green-100 text-green-700 dark:bg-green-500/20 dark:text-green-300',
    cancelled: 'bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-300',
  };

  const inputClass = 'w-full bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl px-3 py-2 text-gray-900 dark:text-white text-xs placeholder-gray-400 dark:placeholder-white/30 focus:border-hit-blue dark:focus:border-hit-yellow/50 focus:outline-none';

  const buildParams = (f = filters) => {
    const params = {};
    Object.entries(f).forEach(([k, v]) => {
      if (v !== '' && v != null) params[k] = v;
    });
    return params;
  };

  const loadCustomers = async (f = filters) => {
    setListLoading(true);
    try {
      const res = await api.get('/customers', { params: buildParams(f) });
      setCustomers(res.data);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Не вдалося завантажити клієнтів');
    } finally {
      setListLoading(false);
    }
  };

  useEffect(() => {
    loadCustomers();
    api.get('/products').then((r) => setProducts(r.data)).catch(() => {});
    api.get('/categories?all=1').then((r) => setCategories(r.data)).catch(() => {});
  }, []);

  const handleApplyFilters = (e) => {
    e.preventDefault();
    setExpandedId(null);
    setDetail(null);
    loadCustomers();
  };

  const handleResetFilters = () => {
    const empty = {
      productId: '',
      categoryId: '',
      productQ: '',
      status: '',
      paymentStatus: '',
      dateFrom: '',
      dateTo: '',
    };
    setFilters(empty);
    setExpandedId(null);
    setDetail(null);
    loadCustomers(empty);
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      const res = await api.get('/customers/export', {
        params: buildParams(),
        responseType: 'blob',
      });
      const blob = new Blob([res.data], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `hitshop-customers-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('CSV завантажено');
    } catch {
      toast.error('Помилка експорту');
    } finally {
      setExporting(false);
    }
  };

  const loadDetail = async (id) => {
    if (expandedId === id) {
      setExpandedId(null);
      setDetail(null);
      return;
    }
    setExpandedId(id);
    setDetailLoading(true);
    setDetail(null);
    try {
      const res = await api.get(`/customers/${id}`);
      setDetail(res.data);
    } catch {
      toast.error('Не вдалося завантажити');
      setExpandedId(null);
    } finally {
      setDetailLoading(false);
    }
  };

  const handleDelete = async (e, id, name) => {
    e.stopPropagation();
    if (!confirm(`Видалити клієнта «${name}»? Замовлення залишаться без прив'язки.`)) return;
    try {
      await api.delete(`/customers/${id}`);
      toast.success('Видалено');
      if (expandedId === id) {
        setExpandedId(null);
        setDetail(null);
      }
      loadCustomers();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Помилка');
    }
  };

  const formatItemLine = (item) => {
    const parts = [
      item.Product?.name || 'Товар',
      item.size || null,
      item.printNumber ? `№${item.printNumber}` : null,
      item.printName ? `«${item.printName}»` : null,
      `×${item.quantity}`,
    ].filter(Boolean);
    return parts.join(' · ');
  };

  return (
    <div>
      <form onSubmit={handleApplyFilters} className="bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-2xl p-4 mb-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-gray-500 dark:text-white/50 text-xs uppercase tracking-wider font-medium">Фільтр покупок / CSV</p>
          <button
            type="button"
            onClick={handleExport}
            disabled={exporting}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-medium bg-green-100 text-green-700 dark:bg-green-500/20 dark:text-green-400 hover:bg-green-200 dark:hover:bg-green-500/30 transition-all disabled:opacity-50"
          >
            <FiDownload size={12} /> {exporting ? '...' : 'Завантажити CSV'}
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          <input
            type="text"
            placeholder="Назва товару (напр. футболка)"
            value={filters.productQ}
            onChange={(e) => setFilters({ ...filters, productQ: e.target.value, productId: '' })}
            className={inputClass}
          />
          <select
            value={filters.productId}
            onChange={(e) => setFilters({ ...filters, productId: e.target.value, productQ: '' })}
            className={inputClass}
          >
            <option value="">Усі товари</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
          <select
            value={filters.categoryId}
            onChange={(e) => setFilters({ ...filters, categoryId: e.target.value })}
            className={inputClass}
          >
            <option value="">Усі категорії</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          <select
            value={filters.status}
            onChange={(e) => setFilters({ ...filters, status: e.target.value })}
            className={inputClass}
          >
            <option value="">Статус замовлення — усі</option>
            {Object.entries(ORDER_STATUS).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
          <select
            value={filters.paymentStatus}
            onChange={(e) => setFilters({ ...filters, paymentStatus: e.target.value })}
            className={inputClass}
          >
            <option value="">Оплата — усі</option>
            {Object.entries(PAYMENT_STATUS).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
          <div className="flex gap-2">
            <input
              type="date"
              value={filters.dateFrom}
              onChange={(e) => setFilters({ ...filters, dateFrom: e.target.value })}
              className={inputClass}
              title="Від"
            />
            <input
              type="date"
              value={filters.dateTo}
              onChange={(e) => setFilters({ ...filters, dateTo: e.target.value })}
              className={inputClass}
              title="До"
            />
          </div>
        </div>
        <div className="flex gap-2">
          <button type="submit" className="btn-primary text-xs">Застосувати</button>
          <button type="button" onClick={handleResetFilters} className="btn-secondary text-xs">Скинути</button>
        </div>
      </form>

      <div className="flex justify-between items-center mb-5">
        <p className="text-gray-400 dark:text-white/40 text-xs">
          {listLoading ? 'Завантаження...' : `${customers.length} клієнтів`}
        </p>
      </div>

      {listLoading ? (
        <p className="text-gray-400 dark:text-white/40 text-sm py-8 text-center">Завантаження...</p>
      ) : customers.length === 0 ? (
        <p className="text-gray-400 dark:text-white/40 text-sm py-8 text-center">Немає клієнтів за цими фільтрами</p>
      ) : (
        <div className="space-y-2">
          {customers.map((c) => (
            <div
              key={c.id}
              className={`bg-gray-50 dark:bg-white/5 border rounded-xl p-3 transition-colors ${
                expandedId === c.id
                  ? 'border-hit-gold/40'
                  : 'border-gray-200 dark:border-white/10 hover:border-gray-300 dark:hover:border-white/20'
              }`}
            >
              <button
                type="button"
                onClick={() => loadDetail(c.id)}
                className="w-full flex items-center gap-3 text-left"
              >
                <div className="w-10 h-10 bg-hit-gold/15 rounded-full flex items-center justify-center shrink-0">
                  <span className="font-heading font-bold text-hit-gold text-sm">
                    {(c.name || '?').charAt(0).toUpperCase()}
                  </span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-gray-900 dark:text-white text-sm font-medium truncate">{c.name}</p>
                  <p className="text-gray-400 dark:text-white/40 text-xs truncate">
                    {c.email}
                    {c.phone ? ` · ${c.phone}` : ''}
                  </p>
                  {(c.deliveryCity || c.deliveryWarehouse) && (
                    <p className="text-gray-400 dark:text-white/30 text-[11px] truncate mt-0.5">
                      {[c.deliveryCity, c.deliveryWarehouse].filter(Boolean).join(' · ')}
                    </p>
                  )}
                  {c.matchedProducts && (
                    <p className="text-hit-blue dark:text-hit-yellow/80 text-[11px] truncate mt-0.5">
                      {c.matchedProducts}
                    </p>
                  )}
                </div>
                <div className="text-right shrink-0">
                  <p className="text-gray-900 dark:text-white text-xs font-medium">
                    {Number(c.ordersCount) || 0} зам.
                  </p>
                  {c.totalSpent != null && (
                    <p className="text-hit-blue dark:text-hit-yellow text-[10px]">
                      {Number(c.totalSpent).toLocaleString('uk-UA')} ₴
                    </p>
                  )}
                  <p className="text-gray-400 dark:text-white/30 text-[10px]">
                    {c.createdAt ? new Date(c.createdAt).toLocaleDateString('uk-UA') : '—'}
                  </p>
                  <p className="text-hit-blue dark:text-hit-yellow text-[10px] mt-0.5">
                    {expandedId === c.id ? 'згорнути ▲' : 'замовлення ▼'}
                  </p>
                </div>
                <span
                  role="button"
                  tabIndex={0}
                  onClick={(e) => handleDelete(e, c.id, c.name)}
                  onKeyDown={(e) => { if (e.key === 'Enter') handleDelete(e, c.id, c.name); }}
                  className="p-1.5 text-gray-300 dark:text-white/30 hover:text-red-400 transition-colors shrink-0"
                  title="Видалити"
                >
                  <FiTrash2 size={14} />
                </span>
              </button>

              {expandedId === c.id && (
                <div className="mt-3 pt-3 border-t border-gray-200 dark:border-white/10">
                  {detailLoading ? (
                    <p className="text-gray-400 text-xs">Завантаження...</p>
                  ) : detail?.orders?.length ? (
                    <div className="space-y-3">
                      <p className="text-gray-400 dark:text-white/40 text-[10px] uppercase tracking-wider">
                        Історія покупок ({detail.orders.length})
                      </p>
                      {detail.orders.map((o) => (
                        <div
                          key={o.id}
                          className="bg-white dark:bg-white/5 border border-gray-100 dark:border-white/10 rounded-xl p-3 space-y-2"
                        >
                          <div className="flex flex-wrap items-center gap-2 justify-between">
                            <div className="flex flex-wrap items-center gap-2">
                              <a
                                href={`/order/${o.orderNumber}`}
                                target="_blank"
                                rel="noreferrer"
                                className="font-heading font-bold text-sm text-hit-blue dark:text-hit-yellow hover:underline"
                                onClick={(e) => e.stopPropagation()}
                              >
                                {o.orderNumber}
                              </a>
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${statusClass[o.status] || 'bg-gray-100 text-gray-600'}`}>
                                {ORDER_STATUS[o.status] || o.status}
                              </span>
                              <span className="text-[10px] text-gray-400 dark:text-white/40">
                                {PAYMENT_STATUS[o.paymentStatus] || o.paymentStatus}
                              </span>
                            </div>
                            <div className="text-right">
                              <p className="text-sm font-semibold text-gray-900 dark:text-white">
                                {Number(o.total).toLocaleString('uk-UA')} ₴
                              </p>
                              <p className="text-[10px] text-gray-400 dark:text-white/30">
                                {o.createdAt ? new Date(o.createdAt).toLocaleString('uk-UA') : ''}
                              </p>
                            </div>
                          </div>
                          {o.items?.length > 0 && (
                            <ul className="space-y-1 border-t border-gray-50 dark:border-white/5 pt-2">
                              {o.items.map((item) => (
                                <li key={item.id} className="flex justify-between gap-3 text-xs">
                                  <span className="text-gray-600 dark:text-white/60 truncate">
                                    {formatItemLine(item)}
                                  </span>
                                  <span className="text-gray-900 dark:text-white shrink-0 font-medium">
                                    {(Number(item.price) * item.quantity).toLocaleString('uk-UA')} ₴
                                  </span>
                                </li>
                              ))}
                            </ul>
                          )}
                          {o.deliveryAddress && (
                            <p className="text-[11px] text-gray-400 dark:text-white/30 truncate">
                              📦 {o.deliveryAddress}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-gray-400 dark:text-white/40 text-xs">Замовлень ще немає</p>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function UsersPanel({ users, onReload }) {
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ username: '', password: '', role: 'warehouse' });
  const [loading, setLoading] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editRole, setEditRole] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const { admin } = useAuth();

  const inputClass = "w-full bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl px-4 py-2.5 text-gray-900 dark:text-white text-sm placeholder-gray-400 dark:placeholder-white/30 focus:border-hit-blue dark:focus:border-hit-yellow/50 focus:outline-none transition-all";

  const handleAdd = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post('/auth/users', form);
      toast.success('Користувача створено');
      setForm({ username: '', password: '', role: 'warehouse' });
      setShowAdd(false);
      onReload();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Помилка');
    } finally { setLoading(false); }
  };

  const handleDelete = async (id) => {
    if (!confirm('Видалити користувача?')) return;
    try {
      await api.delete(`/auth/users/${id}`);
      toast.success('Видалено');
      onReload();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Помилка');
    }
  };

  const handleRoleChange = async (id, role) => {
    try {
      await api.put(`/auth/users/${id}`, { role });
      toast.success('Роль змінено');
      setEditingId(null);
      onReload();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Помилка');
    }
  };

  const handlePasswordReset = async (id) => {
    if (!newPassword || newPassword.length < 4) {
      toast.error('Мінімум 4 символи');
      return;
    }
    try {
      await api.put(`/auth/users/${id}`, { password: newPassword });
      toast.success('Пароль змінено');
      setNewPassword('');
      setEditingId(null);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Помилка');
    }
  };

  return (
    <div>
      <div className="flex justify-between items-center mb-5">
        <p className="text-gray-400 dark:text-white/40 text-xs">{users.length} адмінів / співробітників</p>
        <button onClick={() => setShowAdd(!showAdd)} className="btn-primary flex items-center gap-1.5 text-xs">
          <FiPlus size={13} /> додати
        </button>
      </div>

      {showAdd && (
        <div className="bg-gray-50 dark:bg-white/5 border border-hit-yellow/30 rounded-2xl p-5 mb-5">
          <p className="font-heading font-semibold text-gray-900 dark:text-white text-sm mb-4">новий співробітник</p>
          <form onSubmit={handleAdd} className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <input type="text" placeholder="логін" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} required className={inputClass} />
            <input type="password" placeholder="пароль" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required className={inputClass} />
            <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} className={inputClass}>
              <option value="admin">адмін</option>
              <option value="accountant">бухгалтер</option>
              <option value="warehouse">склад</option>
            </select>
            <div className="md:col-span-3 flex gap-2 mt-1">
              <button type="submit" disabled={loading} className="btn-primary text-xs disabled:opacity-50">{loading ? '...' : 'створити'}</button>
              <button type="button" onClick={() => setShowAdd(false)} className="btn-secondary text-xs">скасувати</button>
            </div>
          </form>
        </div>
      )}

      <div className="space-y-2">
        {users.map((user) => (
          <div key={user.id} className="bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl p-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-gray-100 dark:bg-white/10 rounded-full flex items-center justify-center">
                <FiUsers size={16} className="text-gray-400 dark:text-white/40" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-gray-900 dark:text-white text-sm font-medium">{user.username}</h3>
                <p className="text-gray-400 dark:text-white/40 text-xs">
                  <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-medium ${
                    user.role === 'admin' ? 'bg-red-100 text-red-600 dark:bg-red-500/20 dark:text-red-400' :
                    user.role === 'accountant' ? 'bg-blue-100 text-blue-600 dark:bg-blue-500/20 dark:text-blue-400' :
                    'bg-green-100 text-green-600 dark:bg-green-500/20 dark:text-green-400'
                  }`}>
                    {ROLE_LABELS[user.role] || user.role}
                  </span>
                </p>
              </div>
              <div className="flex gap-1">
                {user.id !== admin?.id && (
                  <>
                    <button onClick={() => { setEditingId(editingId === user.id ? null : user.id); setEditRole(user.role); setNewPassword(''); }}
                      className="w-7 h-7 rounded-lg bg-gray-100 dark:bg-white/5 flex items-center justify-center text-gray-400 dark:text-white/40 hover:text-hit-blue dark:hover:text-hit-yellow transition-colors">
                      <FiEdit2 size={12} />
                    </button>
                    <button onClick={() => handleDelete(user.id)} className="w-7 h-7 rounded-lg bg-gray-100 dark:bg-white/5 flex items-center justify-center text-gray-400 dark:text-white/40 hover:text-red-400 transition-colors">
                      <FiTrash2 size={12} />
                    </button>
                  </>
                )}
              </div>
            </div>

            {editingId === user.id && (
              <div className="mt-3 pt-3 border-t border-gray-200 dark:border-white/10 space-y-3">
                <div>
                  <p className="text-gray-400 dark:text-white/40 text-[10px] uppercase tracking-wider mb-1.5">роль</p>
                  <div className="flex gap-1.5">
                    {[['admin', 'адмін'], ['accountant', 'бухгалтер'], ['warehouse', 'склад']].map(([val, label]) => (
                      <button
                        key={val}
                        onClick={() => handleRoleChange(user.id, val)}
                        className={`px-3 py-1.5 rounded-lg text-[11px] font-medium transition-all ${
                          user.role === val
                            ? 'bg-hit-yellow text-[#0a0e1a]'
                            : 'bg-gray-100 dark:bg-white/5 text-gray-500 dark:text-white/50 border border-gray-200 dark:border-white/10 hover:border-hit-blue dark:hover:border-hit-yellow/50'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="text-gray-400 dark:text-white/40 text-[10px] uppercase tracking-wider mb-1.5">змінити пароль</p>
                  <div className="flex gap-2">
                    <input
                      type="password"
                      placeholder="новий пароль"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="flex-1 bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-lg px-3 py-1.5 text-gray-900 dark:text-white text-xs placeholder-gray-400 dark:placeholder-white/30 focus:border-hit-blue dark:focus:border-hit-yellow/50 focus:outline-none"
                    />
                    <button
                      onClick={() => handlePasswordReset(user.id)}
                      className="px-3 py-1.5 rounded-lg text-[11px] font-medium bg-gray-100 dark:bg-white/5 text-gray-500 dark:text-white/50 border border-gray-200 dark:border-white/10 hover:border-hit-blue dark:hover:border-hit-yellow/50 transition-all"
                    >
                      зберегти
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

const ACTION_LABELS = {
  login: 'вхід',
  create: 'створення',
  update: 'оновлення',
  delete: 'видалення',
  stock_change: 'склад',
};

const ENTITY_LABELS = {
  auth: 'авторизація',
  product: 'товар',
  order: 'замовлення',
  user: 'користувач',
  ttn: 'ТТН',
  settings: 'налаштування',
  audit_log: 'журнал',
};

const ACTION_COLORS = {
  login: 'bg-blue-100 text-blue-600 dark:bg-blue-500/20 dark:text-blue-400',
  create: 'bg-green-100 text-green-600 dark:bg-green-500/20 dark:text-green-400',
  update: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-500/20 dark:text-yellow-400',
  delete: 'bg-red-100 text-red-600 dark:bg-red-500/20 dark:text-red-400',
  stock_change: 'bg-purple-100 text-purple-600 dark:bg-purple-500/20 dark:text-purple-400',
};

function AuditLogsPanel() {
  const [logs, setLogs] = useState([]);
  const [filter, setFilter] = useState('all');
  const [actionFilter, setActionFilter] = useState('');
  const [loading, setLoading] = useState(true);

  const loadLogs = (entity, action) => {
    setLoading(true);
    let params = '?limit=200';
    if (entity && entity !== 'all') params += `&entity=${entity}`;
    if (action) params += `&action=${action}`;
    api.get(`/auth/logs${params}`)
      .then((r) => setLogs(r.data))
      .catch(() => toast.error('Помилка завантаження'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (actionFilter) {
      setFilter('all');
      loadLogs('all', actionFilter);
    } else {
      loadLogs(filter, '');
    }
  }, [filter, actionFilter]);

  const handleDeleteLog = async (id) => {
    if (!confirm('Видалити цей запис журналу?')) return;
    try {
      await api.delete(`/auth/logs/${id}`);
      toast.success('Запис видалено');
      loadLogs(actionFilter ? 'all' : filter, actionFilter || '');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Помилка видалення');
    }
  };

  const handleClearLogs = async () => {
    if (!confirm('Очистити весь журнал? Цю дію неможливо скасувати.')) return;
    try {
      const res = await api.delete('/auth/logs');
      toast.success(`Очищено: ${res.data.deleted || 0} записів`);
      loadLogs(actionFilter ? 'all' : filter, actionFilter || '');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Помилка очищення');
    }
  };

  const filterClass = (val) => `px-3 py-1 rounded-full text-[10px] font-medium transition-all cursor-pointer ${
    filter === val
      ? 'bg-hit-yellow text-[#0a0e1a]'
      : 'bg-gray-100 dark:bg-white/5 text-gray-500 dark:text-white/50 border border-gray-200 dark:border-white/10 hover:border-gray-300 dark:hover:border-white/20'
  }`;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="flex flex-wrap gap-1.5">
          {[['all', 'всі'], ['auth', 'вхід'], ['product', 'товари'], ['order', 'замовлення'], ['ttn', 'ТТН'], ['user', 'користувачі']].map(([val, label]) => (
            <button key={val} onClick={() => { setActionFilter(''); setFilter(val); }} className={filterClass(!actionFilter && filter === val ? val : '')}>{label}</button>
          ))}
          <button onClick={() => setActionFilter(actionFilter === 'stock_change' ? '' : 'stock_change')} className={filterClass(actionFilter === 'stock_change' ? 'stock_change' : '')}>
            склад
          </button>
        </div>
        {logs.length > 0 && (
          <button
            onClick={handleClearLogs}
            className="text-[10px] text-red-500 hover:text-red-600 border border-red-200 dark:border-red-500/30 px-3 py-1 rounded-full transition-colors"
          >
            очистити журнал
          </button>
        )}
      </div>

      {loading ? (
        <p className="text-gray-400 dark:text-white/40 text-sm text-center py-10">завантаження...</p>
      ) : logs.length === 0 ? (
        <p className="text-gray-400 dark:text-white/40 text-sm text-center py-10">записів немає</p>
      ) : (
        <div className="space-y-1.5">
          {logs.map((log) => (
            <div key={log.id} className="bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl p-3 flex items-start gap-3">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1 flex-wrap">
                  <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-medium ${ACTION_COLORS[log.action] || 'bg-gray-100 text-gray-600 dark:bg-white/10 dark:text-white/60'}`}>
                    {ACTION_LABELS[log.action] || log.action}
                  </span>
                  <span className="text-gray-400 dark:text-white/30 text-[10px]">
                    {ENTITY_LABELS[log.entity] || log.entity}
                  </span>
                  <span className="text-gray-900 dark:text-white text-xs font-medium">{log.adminUsername || '—'}</span>
                </div>
                {log.details && (
                  <p className="text-gray-500 dark:text-white/50 text-xs truncate">{log.details}</p>
                )}
              </div>
              <div className="text-right flex-shrink-0 flex flex-col items-end gap-1">
                <p className="text-gray-400 dark:text-white/30 text-[10px]">
                  {new Date(log.createdAt).toLocaleDateString('uk-UA')}
                </p>
                <p className="text-gray-300 dark:text-white/20 text-[10px]">
                  {new Date(log.createdAt).toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' })}
                </p>
                <button
                  onClick={() => handleDeleteLog(log.id)}
                  className="w-6 h-6 rounded-md bg-gray-100 dark:bg-white/5 flex items-center justify-center text-gray-400 dark:text-white/30 hover:text-red-400 transition-colors"
                  title="Видалити запис"
                >
                  <FiTrash2 size={11} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function ProductForm({ product, categories, onClose, onSaved, limited = false }) {
  const parseSizes = (raw) => {
    if (!raw) return [];
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (Array.isArray(parsed)) return parsed.map(s => ({ size: s, qty: 0 }));
    return Object.entries(parsed).map(([size, qty]) => ({ size, qty }));
  };

  const [form, setForm] = useState({
    name: product?.name || '', description: product?.description || '',
    price: product?.price || '',
    memberPrice: product?.memberPrice ?? '',
    categoryId: product?.categoryId || product?.category_id || '',
    featured: product?.featured || false,
    printNumberEnabled: product?.printNumberEnabled || false,
    printNumberPrice: product?.printNumberPrice ?? '',
    printNameEnabled: product?.printNameEnabled || false,
    printNamePrice: product?.printNamePrice ?? '',
  });
  const [charRows, setCharRows] = useState(() => {
    const chars = product?.characteristics;
    if (chars && typeof chars === 'object') return Object.entries(chars).map(([key, value]) => ({ key, value }));
    return [];
  });
  const [newCharKey, setNewCharKey] = useState('');
  const [newCharValue, setNewCharValue] = useState('');

  const [sizeChartHeaders, setSizeChartHeaders] = useState(() => {
    const sc = product?.sizeChart;
    if (sc && sc.headers) return sc.headers;
    return ['Розмір', 'Груди (см)', 'Довжина (см)'];
  });
  const [sizeChartRows, setSizeChartRows] = useState(() => {
    const sc = product?.sizeChart;
    if (sc && sc.rows) return sc.rows;
    return [];
  });
  const [sizeChartEnabled, setSizeChartEnabled] = useState(() => !!(product?.sizeChart));
  const [sizeRows, setSizeRows] = useState(() => {
    const rows = parseSizes(product?.sizes);
    return rows.length > 0 ? rows : [];
  });
  const [newSize, setNewSize] = useState('');
  const [newQty, setNewQty] = useState(0);
  const [image, setImage] = useState(null);
  const [loading, setLoading] = useState(false);

  const inputClass = "w-full bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl px-4 py-2.5 text-gray-900 dark:text-white text-sm placeholder-gray-400 dark:placeholder-white/30 focus:border-hit-blue dark:focus:border-hit-yellow/50 focus:outline-none transition-all";

  const addSize = () => {
    const s = newSize.trim().toUpperCase();
    if (!s) return;
    if (sizeRows.some(r => r.size === s)) { toast.error('такий розмір вже є'); return; }
    setSizeRows([...sizeRows, { size: s, qty: parseInt(newQty) || 0 }]);
    setNewSize('');
    setNewQty(0);
  };

  const removeSize = (idx) => setSizeRows(sizeRows.filter((_, i) => i !== idx));

  const updateSizeQty = (idx, qty) => {
    const rows = [...sizeRows];
    rows[idx].qty = parseInt(qty) || 0;
    setSizeRows(rows);
  };

  const isCreate = !product;
  const showCreateBasics = limited && isCreate;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    const formData = new FormData();
    formData.append('name', form.name);

    if (sizeRows.length > 0) {
      const sizesObj = {};
      sizeRows.forEach(r => { sizesObj[r.size] = r.qty; });
      formData.append('sizes', JSON.stringify(sizesObj));
      formData.append('stock', Object.values(sizesObj).reduce((a, b) => a + b, 0));
    } else {
      formData.append('sizes', JSON.stringify({}));
      formData.append('stock', 0);
    }

    if (limited) {
      formData.append('price', form.price);
      formData.append('memberPrice', form.memberPrice === '' ? '' : form.memberPrice);
      if (isCreate) {
        formData.append('categoryId', form.categoryId);
        formData.append('description', '');
        formData.append('featured', false);
      }
    } else {
      formData.append('description', form.description);
      formData.append('price', form.price);
      formData.append('memberPrice', form.memberPrice === '' ? '' : form.memberPrice);
      formData.append('categoryId', form.categoryId);
      formData.append('featured', form.featured);
      formData.append('printNumberEnabled', form.printNumberEnabled);
      formData.append('printNumberPrice', form.printNumberPrice === '' ? 0 : form.printNumberPrice);
      formData.append('printNameEnabled', form.printNameEnabled);
      formData.append('printNamePrice', form.printNamePrice === '' ? 0 : form.printNamePrice);

      if (charRows.length > 0) {
        const charsObj = {};
        charRows.forEach(r => { if (r.key.trim()) charsObj[r.key.trim()] = r.value; });
        formData.append('characteristics', JSON.stringify(charsObj));
      } else {
        formData.append('characteristics', '');
      }

      if (sizeChartEnabled && sizeChartRows.length > 0) {
        formData.append('sizeChart', JSON.stringify({ headers: sizeChartHeaders, rows: sizeChartRows }));
      } else {
        formData.append('sizeChart', '');
      }

      if (image) formData.append('image', image);
    }

    try {
      if (product) { await api.put(`/products/${product.id}`, formData); toast.success('збережено ✓'); }
      else { await api.post('/products', formData); toast.success('додано ✓'); }
      onSaved();
    } catch (err) { toast.error(err.response?.data?.error || 'помилка'); }
    finally { setLoading(false); }
  };

  return (
    <div className="bg-gray-50 dark:bg-white/5 border border-hit-yellow/30 rounded-2xl p-5 mb-5">
      <p className="font-heading font-semibold text-gray-900 dark:text-white text-sm mb-4">
        {product ? (limited ? 'редагувати назву / ціну / наявність' : 'редагувати') : 'новий товар'}
      </p>
      <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="md:col-span-2"><input type="text" placeholder="назва" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required className={inputClass} /></div>
        {limited && (
          <>
            <input type="number" placeholder="ціна для гостя" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} required className={inputClass} />
            <input type="number" placeholder="ціна для зареєстрованих" value={form.memberPrice} onChange={(e) => setForm({ ...form, memberPrice: e.target.value })} className={inputClass} />
            {showCreateBasics && (
              <select value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })} required className={inputClass}>
                <option value="">категорія</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            )}
          </>
        )}
        {!limited && (
        <>
        <div className="md:col-span-2"><textarea placeholder="опис" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={2} className={`${inputClass} resize-none`} /></div>
        <div className="md:col-span-2">
          <p className="text-gray-500 dark:text-white/50 text-xs uppercase tracking-wider mb-2">характеристики</p>
          {charRows.length > 0 && (
            <div className="space-y-1.5 mb-3">
              {charRows.map((row, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <span className="min-w-[100px] text-xs font-medium text-gray-900 dark:text-white bg-gray-100 dark:bg-white/10 rounded-lg py-1.5 px-2 truncate">{row.key}</span>
                  <input type="text" value={row.value} onChange={(e) => { const rows = [...charRows]; rows[idx].value = e.target.value; setCharRows(rows); }}
                    className="flex-1 bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-lg px-2 py-1.5 text-gray-900 dark:text-white text-xs focus:border-hit-blue dark:focus:border-hit-yellow/50 focus:outline-none" />
                  <button type="button" onClick={() => setCharRows(charRows.filter((_, i) => i !== idx))} className="text-red-400 hover:text-red-500 text-xs">✕</button>
                </div>
              ))}
            </div>
          )}
          <div className="flex items-center gap-2">
            <input type="text" placeholder="назва (Матеріал, Сезон...)" value={newCharKey} onChange={(e) => setNewCharKey(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (newCharKey.trim() && newCharValue.trim()) { setCharRows([...charRows, { key: newCharKey.trim(), value: newCharValue.trim() }]); setNewCharKey(''); setNewCharValue(''); } } }}
              className="w-40 bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-lg px-3 py-1.5 text-gray-900 dark:text-white text-xs placeholder-gray-400 dark:placeholder-white/30 focus:border-hit-blue dark:focus:border-hit-yellow/50 focus:outline-none" />
            <input type="text" placeholder="значення" value={newCharValue} onChange={(e) => setNewCharValue(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (newCharKey.trim() && newCharValue.trim()) { setCharRows([...charRows, { key: newCharKey.trim(), value: newCharValue.trim() }]); setNewCharKey(''); setNewCharValue(''); } } }}
              className="flex-1 bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-lg px-3 py-1.5 text-gray-900 dark:text-white text-xs placeholder-gray-400 dark:placeholder-white/30 focus:border-hit-blue dark:focus:border-hit-yellow/50 focus:outline-none" />
            <button type="button" onClick={() => { if (newCharKey.trim() && newCharValue.trim()) { setCharRows([...charRows, { key: newCharKey.trim(), value: newCharValue.trim() }]); setNewCharKey(''); setNewCharValue(''); } }} className="text-hit-blue dark:text-hit-yellow text-xs font-medium hover:underline whitespace-nowrap">+ додати</button>
          </div>
        </div>
        <input type="number" placeholder="ціна для гостя" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} required className={inputClass} />
        <input type="number" placeholder="ціна для зареєстрованих" value={form.memberPrice} onChange={(e) => setForm({ ...form, memberPrice: e.target.value })} className={inputClass} />
        <select value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })} required className={inputClass}>
          <option value="">категорія</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        </>
        )}

        <div className="md:col-span-2">
          <p className="text-gray-500 dark:text-white/50 text-xs uppercase tracking-wider mb-2">розміри та кількість</p>
          {sizeRows.length > 0 && (
            <div className="space-y-1.5 mb-3">
              {sizeRows.map((row, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <span className="w-14 text-center text-xs font-medium text-gray-900 dark:text-white bg-gray-100 dark:bg-white/10 rounded-lg py-1.5">{row.size}</span>
                  <input type="number" min="0" value={row.qty} onChange={(e) => updateSizeQty(idx, e.target.value)}
                    className="w-20 bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-lg px-2 py-1.5 text-gray-900 dark:text-white text-xs text-center focus:border-hit-blue dark:focus:border-hit-yellow/50 focus:outline-none" />
                  <span className="text-gray-400 dark:text-white/30 text-[10px]">шт</span>
                  <button type="button" onClick={() => removeSize(idx)} className="text-red-400 hover:text-red-500 text-xs ml-1">✕</button>
                </div>
              ))}
              <p className="text-gray-400 dark:text-white/30 text-[10px] mt-1">
                загалом: {sizeRows.reduce((sum, r) => sum + r.qty, 0)} шт
              </p>
            </div>
          )}
          <div className="flex items-center gap-2">
            <input type="text" placeholder="розмір (S, M, L, XL...)" value={newSize} onChange={(e) => setNewSize(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addSize(); } }}
              className="w-40 bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-lg px-3 py-1.5 text-gray-900 dark:text-white text-xs placeholder-gray-400 dark:placeholder-white/30 focus:border-hit-blue dark:focus:border-hit-yellow/50 focus:outline-none" />
            <input type="number" min="0" placeholder="кіл-ть" value={newQty} onChange={(e) => setNewQty(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addSize(); } }}
              className="w-20 bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-lg px-2 py-1.5 text-gray-900 dark:text-white text-xs text-center placeholder-gray-400 dark:placeholder-white/30 focus:border-hit-blue dark:focus:border-hit-yellow/50 focus:outline-none" />
            <button type="button" onClick={addSize} className="text-hit-blue dark:text-hit-yellow text-xs font-medium hover:underline">+ додати</button>
          </div>
        </div>

        {!limited && (
        <>
        {/* Розмірна сітка */}
        <div className="md:col-span-2">
          <label className="flex items-center gap-2 text-gray-500 dark:text-white/50 text-xs cursor-pointer mb-2">
            <input type="checkbox" checked={sizeChartEnabled} onChange={(e) => setSizeChartEnabled(e.target.checked)} className="w-3.5 h-3.5 rounded" />
            <span className="uppercase tracking-wider">розмірна сітка</span>
          </label>
          {sizeChartEnabled && (
            <div className="bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl p-3 space-y-2">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[10px] text-gray-400 dark:text-white/30">Колонки:</span>
                {sizeChartHeaders.map((h, idx) => (
                  <div key={idx} className="flex items-center gap-1">
                    <input type="text" value={h} onChange={(e) => { const nh = [...sizeChartHeaders]; nh[idx] = e.target.value; setSizeChartHeaders(nh); }}
                      className="w-24 bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded px-2 py-1 text-[10px] text-gray-900 dark:text-white focus:outline-none focus:border-hit-gold" />
                    {idx > 0 && <button type="button" onClick={() => { setSizeChartHeaders(sizeChartHeaders.filter((_, i) => i !== idx)); setSizeChartRows(sizeChartRows.map(r => r.filter((_, i) => i !== idx))); }} className="text-red-400 text-[10px]">✕</button>}
                  </div>
                ))}
              </div>
              {sizeChartRows.length > 0 && (
                <div className="space-y-1">
                  {sizeChartRows.map((row, rIdx) => (
                    <div key={rIdx} className="flex items-center gap-1">
                      {row.map((cell, cIdx) => (
                        <input key={cIdx} type="text" value={cell} onChange={(e) => { const nr = [...sizeChartRows]; nr[rIdx] = [...nr[rIdx]]; nr[rIdx][cIdx] = e.target.value; setSizeChartRows(nr); }}
                          className="w-20 flex-1 bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded px-2 py-1 text-[10px] text-gray-900 dark:text-white focus:outline-none focus:border-hit-gold" />
                      ))}
                      <button type="button" onClick={() => setSizeChartRows(sizeChartRows.filter((_, i) => i !== rIdx))} className="text-red-400 text-[10px]">✕</button>
                    </div>
                  ))}
                </div>
              )}
              <div className="flex items-center gap-3">
                <button type="button" onClick={() => setSizeChartRows([...sizeChartRows, sizeChartHeaders.map(() => '')])} className="text-hit-blue dark:text-hit-yellow text-xs font-medium hover:underline">+ рядок</button>
                <button type="button" onClick={() => { setSizeChartHeaders([...sizeChartHeaders, 'Нова']); setSizeChartRows(sizeChartRows.map(r => [...r, ''])); }} className="text-hit-blue dark:text-hit-yellow text-xs font-medium hover:underline">+ колонка</button>
              </div>
            </div>
          )}
        </div>

        <div><input type="file" accept="image/*" onChange={(e) => setImage(e.target.files[0])} className="text-xs text-gray-400 file:mr-3 file:py-1.5 file:px-3 file:rounded-full file:border-0 file:bg-hit-yellow file:text-[#0a0e1a] file:text-xs file:font-medium file:cursor-pointer" /></div>
        <div className="space-y-2">
          <label className="flex items-center gap-2 text-gray-500 dark:text-white/50 text-xs cursor-pointer">
            <input type="checkbox" checked={form.featured} onChange={(e) => setForm({ ...form, featured: e.target.checked })} className="w-3.5 h-3.5 rounded" /> популярний
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-2 text-gray-500 dark:text-white/50 text-xs cursor-pointer">
              <input type="checkbox" checked={form.printNumberEnabled} onChange={(e) => setForm({ ...form, printNumberEnabled: e.target.checked })} className="w-3.5 h-3.5 rounded" /> набивка номеру
            </label>
            {form.printNumberEnabled && (
              <input
                type="number"
                min="0"
                step="1"
                value={form.printNumberPrice}
                onChange={(e) => setForm({ ...form, printNumberPrice: e.target.value })}
                placeholder="ціна ₴"
                className="w-24 bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-lg px-2 py-1 text-gray-900 dark:text-white text-xs"
              />
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-2 text-gray-500 dark:text-white/50 text-xs cursor-pointer">
              <input type="checkbox" checked={form.printNameEnabled} onChange={(e) => setForm({ ...form, printNameEnabled: e.target.checked })} className="w-3.5 h-3.5 rounded" /> набивка тексту
            </label>
            {form.printNameEnabled && (
              <input
                type="number"
                min="0"
                step="1"
                value={form.printNamePrice}
                onChange={(e) => setForm({ ...form, printNamePrice: e.target.value })}
                placeholder="ціна ₴"
                className="w-24 bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-lg px-2 py-1 text-gray-900 dark:text-white text-xs"
              />
            )}
          </div>
        </div>
        </>
        )}
        <div className="md:col-span-2 flex gap-2 mt-1">
          <button type="submit" disabled={loading} className="btn-primary text-xs disabled:opacity-50">{loading ? '...' : product ? 'зберегти' : 'додати'}</button>
          <button type="button" onClick={onClose} className="btn-secondary text-xs">скасувати</button>
        </div>
      </form>
    </div>
  );
}
