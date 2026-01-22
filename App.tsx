
import React, { useState, useEffect } from 'react';
import { User, UserRole, Product, Sale, ActivityLog, SaleStatus, SaleItem, Language, AppNotification, NotificationType } from './types';
import { storage } from './services/storage';
import Layout from './components/Layout';
import Auth from './components/Auth';
import POS from './components/POS';
import Dashboard from './components/Dashboard';
import Inventory from './components/Inventory';
import Reports from './components/Reports';
import Settings from './components/Settings';

const App: React.FC = () => {
  const [user, setUser] = useState<User | null>(null);
  const [currentView, setCurrentView] = useState<string>('pos');
  const [products, setProducts] = useState<Product[]>(storage.getProducts());
  const [sales, setSales] = useState<Sale[]>(storage.getSales());
  const [users, setUsers] = useState<User[]>(storage.getUsers());
  const [logs, setLogs] = useState<ActivityLog[]>(storage.getLogs());
  const [notifications, setNotifications] = useState<AppNotification[]>(storage.getNotifications());
  const [authError, setAuthError] = useState<string | null>(null);
  const [adminSecret, setAdminSecret] = useState<string>(storage.getAdminSecret());
  const [language, setLanguage] = useState<Language>(storage.getLanguage());

  // Persistence effects
  useEffect(() => { storage.saveProducts(products); }, [products]);
  useEffect(() => { storage.saveSales(sales); }, [sales]);
  useEffect(() => { storage.saveUsers(users); }, [users]);
  useEffect(() => { setLogs(storage.getLogs()); }, [sales, users]);
  useEffect(() => { storage.saveNotifications(notifications); }, [notifications]);
  useEffect(() => { storage.saveLanguage(language); }, [language]);
  useEffect(() => { storage.saveAdminSecret(adminSecret); }, [adminSecret]);

  const handleLogin = (username: string, password: string, role: UserRole) => {
    setAuthError(null);
    const existing = users.find(u => 
      u.username.toLowerCase() === username.toLowerCase() && 
      u.role === role && 
      u.password === password
    );

    if (existing) {
      if (!existing.isApproved) {
        setAuthError(language === 'AR' ? "حسابك بانتظار موافقة المدير." : "Your account is waiting for manager approval.");
        return;
      }
      if (!existing.active) {
        setAuthError(language === 'AR' ? "هذا الحساب تم توقيفه من طرف المدير." : "This account has been deactivated by the manager.");
        return;
      }
      setUser(existing);
      setCurrentView(role === UserRole.ADMIN ? 'dashboard' : 'pos');
      storage.addLog({ userId: existing.id, username: existing.username, action: 'Logged in' });
    } else {
      setAuthError(language === 'AR' ? "معلومات الدخول غير صحيحة. يرجى التأكد من الاسم وكلمة السر." : "Invalid credentials. Please check your username, password and role.");
    }
  };

  const handleRegister = (username: string, password: string, role: UserRole, secret?: string) => {
    setAuthError(null);
    if (role === UserRole.ADMIN && secret !== adminSecret) {
      setAuthError(language === 'AR' ? "رمز المدير السري غير صحيح." : "Invalid Admin Secret Code. Manager approval required.");
      return;
    }
    
    if (users.find(u => u.username.toLowerCase() === username.toLowerCase())) {
      setAuthError(language === 'AR' ? "هذا الاسم مستخدم بالفعل." : "This username is already taken. Try another one.");
      return;
    }

    const newUser: User = {
      id: Math.random().toString(36).substr(2, 9),
      username,
      password,
      role,
      active: true,
      isApproved: false // Requires Admin Approval
    };
    
    setUsers([...users, newUser]);

    // Notify Admin
    const newNotif: AppNotification = {
      id: Date.now().toString(),
      type: NotificationType.REGISTRATION,
      title: language === 'AR' ? "طلب تسجيل جديد" : "New Registration Request",
      message: `${username} (${role})`,
      timestamp: Date.now(),
      read: false,
      data: { userId: newUser.id }
    };
    setNotifications([newNotif, ...notifications]);

    alert(language === 'AR' ? "تم إرسال طلبك! يرجى انتظار موافقة المدير." : "Request sent! Please wait for manager approval.");
  };

  const handleLogout = () => {
    if (user) {
      storage.addLog({ userId: user.id, username: user.username, action: 'Logged out' });
    }
    setUser(null);
    setAuthError(null);
  };

  const handleCompleteSale = (items: SaleItem[], received: number, type: 'SALE' | 'RENTAL' = 'SALE') => {
    if (!user) return;
    
    const totalAmount = items.reduce((sum, i) => sum + (i.unitPrice * i.quantity), 0);
    const newSale: Sale = {
      id: (type === 'RENTAL' ? 'RENT-' : 'SALE-') + Math.random().toString(36).substr(2, 6).toUpperCase(),
      timestamp: Date.now(),
      items,
      totalAmount,
      receivedAmount: received,
      changeAmount: received - totalAmount,
      status: SaleStatus.COMPLETED,
      sellerId: user.id,
      sellerName: user.username,
      type
    };

    const updatedProducts = products.map(p => {
      const soldItem = items.find(i => i.productId === p.id);
      if (soldItem) {
        return { 
          ...p, 
          stock: Math.max(0, p.stock - soldItem.quantity),
          rentalCount: type === 'RENTAL' ? (p.rentalCount || 0) + soldItem.quantity : (p.rentalCount || 0)
        };
      }
      return p;
    });

    setProducts(updatedProducts);
    setSales([...sales, newSale]);
    storage.addLog({ userId: user.id, username: user.username, action: `Completed ${type.toLowerCase()} ${newSale.id}` });
  };

  const handleReturnProduct = (productId: string) => {
    if (!user) return;
    const updatedProducts = products.map(p => {
        if (p.id === productId) {
            return { ...p, stock: 1 };
        }
        return p;
    });
    setProducts(updatedProducts);
    storage.addLog({ userId: user.id, username: user.username, action: `Returned rental item: ${productId}` });
  };

  const handleCancelSale = (id: string, reason: string) => {
    if (!user) return;
    const sale = sales.find(s => s.id === id);
    if (!sale) return;

    // Restore Stock
    const updatedProducts = products.map(p => {
      const returnedItem = sale.items.find(i => i.productId === p.id);
      if (returnedItem) {
        const newStock = sale.type === 'RENTAL' ? 1 : p.stock + returnedItem.quantity;
        return { 
          ...p, 
          stock: newStock,
          rentalCount: sale.type === 'RENTAL' ? Math.max(0, (p.rentalCount || 0) - returnedItem.quantity) : (p.rentalCount || 0)
        };
      }
      return p;
    });

    setProducts(updatedProducts);
    setSales(sales.filter(s => s.id !== id));

    // Notify Admin about refund reason
    const newNotif: AppNotification = {
      id: Date.now().toString(),
      type: NotificationType.REFUND,
      title: language === 'AR' ? "استرجاع عملية بيع" : "Sale Refunded",
      message: `${sale.id} by ${user.username}: ${reason}`,
      timestamp: Date.now(),
      read: false,
      data: { saleId: sale.id, reason, seller: user.username }
    };
    setNotifications([newNotif, ...notifications]);

    storage.addLog({ userId: user.id, username: user.username, action: `Refunded & Removed ${sale.type.toLowerCase()} ${id}: ${reason}` });
  };

  const handleMarkNotifRead = (id: string) => {
    setNotifications(notifications.map(n => n.id === id ? { ...n, read: true } : n));
  };

  const handleClearNotifs = () => {
    setNotifications([]);
  };

  const handleApproveUser = (id: string) => {
    setUsers(users.map(u => u.id === id ? { ...u, isApproved: true } : u));
    setNotifications(notifications.filter(n => !(n.type === NotificationType.REGISTRATION && n.data?.userId === id)));
  };

  const handleRejectUser = (id: string) => {
    setUsers(users.filter(u => u.id !== id));
    setNotifications(notifications.filter(n => !(n.type === NotificationType.REGISTRATION && n.data?.userId === id)));
  };

  const renderView = () => {
    if (!user) return <Auth onLogin={handleLogin} onRegister={handleRegister} error={authError} lang={language} onSetLang={setLanguage} />;

    switch (currentView) {
      case 'pos': return <POS products={products} onCompleteSale={(items, received) => handleCompleteSale(items, received, 'SALE')} onReturnItem={handleReturnProduct} lang={language} mode="SALE" />;
      case 'rental_pos': return <POS products={products} onCompleteSale={(items, received) => handleCompleteSale(items, received, 'RENTAL')} onReturnItem={handleReturnProduct} lang={language} mode="RENTAL" />;
      case 'dashboard': return <Dashboard sales={sales} products={products} lang={language} />;
      case 'inventory': return (
        <Inventory 
          lang={language}
          products={products} 
          onAdd={p => setProducts([...products, { ...p, id: Date.now().toString(), rentalCount: 0 }])}
          onEdit={p => setProducts(products.map(old => old.id === p.id ? p : old))}
          onDelete={id => setProducts(products.filter(p => p.id !== id))}
        />
      );
      case 'reports': return <Reports lang={language} sales={sales} products={products} onCancelSale={handleCancelSale} />;
      case 'settings': return (
        <Settings 
          lang={language}
          users={users} 
          logs={logs}
          notifications={notifications}
          onMarkNotifRead={handleMarkNotifRead}
          onClearNotifs={handleClearNotifs}
          onApproveUser={handleApproveUser}
          onRejectUser={handleRejectUser}
          adminSecret={adminSecret}
          setAdminSecret={setAdminSecret}
          onAddUser={u => setUsers([...users, { ...u, id: Date.now().toString(), isApproved: true }])}
          onUpdateUser={u => setUsers(users.map(old => old.id === u.id ? u : old))}
          onDeleteUser={id => setUsers(users.filter(u => u.id !== id))}
        />
      );
      default: return <POS products={products} onCompleteSale={(items, received) => handleCompleteSale(items, received, 'SALE')} onReturnItem={handleReturnProduct} lang={language} mode="SALE" />;
    }
  };

  return (
    <Layout 
      user={user} 
      lang={language}
      onSetLang={setLanguage}
      currentView={currentView} 
      onNavigate={setCurrentView} 
      onLogout={handleLogout}
      notifCount={notifications.filter(n => !n.read).length}
    >
      {renderView()}
    </Layout>
  );
};

export default App;
