'use client';

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Users, Ticket, Megaphone, ClipboardList, Settings, 
  Wallet, LogOut, Search, ShieldAlert, Plus, Minus, Trash2, 
  Check, X, TrendingUp, DollarSign, Activity, Code, Menu, ExternalLink, Edit2
} from 'lucide-react';
import { User, Withdrawal, Ad, Stats, Task } from '../types';
import { db } from '@/lib/firebase';
import { 
  collection, query, getDocs, doc, updateDoc, 
  increment, onSnapshot, deleteDoc, setDoc, 
  addDoc, serverTimestamp, orderBy, where, writeBatch
} from 'firebase/firestore';

interface AdminDashboardProps {
  onLogout: () => void;
}

const AdminDashboard: React.FC<AdminDashboardProps> = ({ onLogout }) => {
  const [activeTab, setActiveTab] = useState('analytics');
  const [users, setUsers] = useState<User[]>([]);
  const [withdrawals, setWithdrawals] = useState<Withdrawal[]>([]);
  const [ads, setAds] = useState<Ad[]>([]);
  const [coupons, setCoupons] = useState<any[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [selectedTasks, setSelectedTasks] = useState<string[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [settings, setSettings] = useState<any>({});
  const [loading, setLoading] = useState(true);
  const [notification, setNotification] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [showMobileMenu, setShowMobileMenu] = useState(false);

  const showNotification = (message: string, type: 'success' | 'error' = 'success') => {
    setNotification({ message, type });
    setTimeout(() => setNotification(null), 3000);
  };

  // Form states
  const [couponForm, setCouponForm] = useState({ code: '', reward: 100, usage_limit: 10, expiry_date: '' });
  const [adForm, setAdForm] = useState({ placement: 'main_game', code: '', device_targeting: 'both' });
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [taskForm, setTaskForm] = useState({ title: '', reward: 50, time_estimate: '1 min', category: 'Social Media', icon: 'Star', link: '', wait_time: 0, expiry_hours: 0 });

  useEffect(() => {
    const unsubUsers = onSnapshot(query(collection(db, 'users'), orderBy('join_date', 'desc')), (snap) => {
      setUsers(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as any)));
    });

    const unsubWithdrawals = onSnapshot(query(collection(db, 'withdrawals'), orderBy('created_at', 'desc')), (snap) => {
      setWithdrawals(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as any)));
    });

    const unsubAds = onSnapshot(collection(db, 'ads'), (snap) => {
      setAds(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as any)));
    });

    const unsubCoupons = onSnapshot(query(collection(db, 'coupons'), orderBy('code')), (snap) => {
      setCoupons(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as any)));
    });

    const unsubTasks = onSnapshot(query(collection(db, 'tasks'), orderBy('title')), (snap) => {
      setTasks(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as any)));
    });

    const unsubSettings = onSnapshot(collection(db, 'settings'), (snap) => {
      const s: any = {};
      snap.docs.forEach(doc => s[doc.id] = doc.data().value);
      setSettings(s);
    });

    setLoading(false);

    return () => {
      unsubUsers();
      unsubWithdrawals();
      unsubAds();
      unsubCoupons();
      unsubTasks();
      unsubSettings();
    };
  }, []);

  useEffect(() => {
    // Calculate stats from local state
    if (users.length >= 0) {
      setStats({
        totalUsers: users.length,
        totalCoins: users.reduce((acc, u) => acc + (u.total_earned || 0), 0),
        activeTasks: tasks.length
      });
    }
  }, [users, tasks]);

  const handleUserAction = async (userId: string, action: string, amount?: number, reason?: string) => {
    let finalAmount = amount;
    if (action === 'add' || action === 'deduct') {
      const input = prompt(`Enter amount to ${action}:`, amount?.toString() || '100');
      if (input === null) return;
      finalAmount = parseInt(input);
      if (isNaN(finalAmount)) {
        showNotification('Invalid amount', 'error');
        return;
      }
    }

    try {
      const userRef = doc(db, 'users', userId);
      if (action === 'block') {
        await updateDoc(userRef, { is_blocked: true, block_reason: reason || '' });
      } else if (action === 'unblock') {
        await updateDoc(userRef, { is_blocked: false });
      } else if (action === 'add') {
        await updateDoc(userRef, { 
          balance: increment(finalAmount || 0), 
          total_earned: increment(finalAmount || 0) 
        });
      } else if (action === 'deduct') {
        await updateDoc(userRef, { 
          balance: increment(-(finalAmount || 0)) 
        });
      }
      showNotification(`User balance ${action === 'add' ? 'increased' : 'decreased'} successfully`);
    } catch (err) {
      showNotification('Action failed', 'error');
    }
  };

  const handleWithdrawalAction = async (id: string, action: string) => {
    try {
      await updateDoc(doc(db, 'withdrawals', id), { status: action });
      showNotification(`Withdrawal ${action} successfully`);
    } catch (err) {
      showNotification('Action failed', 'error');
    }
  };

  const handleDeleteCoupon = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'coupons', id));
      showNotification('Coupon deleted');
    } catch (err) {
      showNotification('Delete failed', 'error');
    }
  };

  const handleSettingUpdate = async (key: string, value: any) => {
    try {
      await setDoc(doc(db, 'settings', key), { value: value.toString() });
      showNotification('Setting updated');
    } catch (err) {
      showNotification('Update failed', 'error');
    }
  };

  const handleAddCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await addDoc(collection(db, 'coupons'), {
        ...couponForm,
        used_count: 0,
        is_active: true,
        created_at: serverTimestamp()
      });
      setCouponForm({ code: '', reward: 100, usage_limit: 10, expiry_date: '' });
      showNotification('Coupon created');
    } catch (err) {
      showNotification('Creation failed', 'error');
    }
  };

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      let expires_at = null;
      if (taskForm.expiry_hours > 0) {
        expires_at = new Date(Date.now() + taskForm.expiry_hours * 3600000).toISOString();
      }

      const taskData = {
        title: taskForm.title,
        reward: taskForm.reward,
        time_estimate: taskForm.time_estimate,
        category: taskForm.category,
        icon: taskForm.icon || 'Star',
        link: taskForm.link || null,
        wait_time: taskForm.wait_time || 0,
        expires_at,
        is_active: true,
        created_at: serverTimestamp()
      };

      if (editingTask) {
        await updateDoc(doc(db, 'tasks', editingTask.id as string), taskData);
        showNotification('Task updated');
      } else {
        await addDoc(collection(db, 'tasks'), taskData);
        showNotification('Task added');
      }
      
      setTaskForm({ title: '', reward: 50, time_estimate: '1 min', category: 'Social Media', icon: 'Star', link: '', wait_time: 0, expiry_hours: 0 });
      setEditingTask(null);
    } catch (err) {
      console.error('Failed to save task', err);
      showNotification('Save failed', 'error');
    }
  };

  const handleEditTask = (task: Task) => {
    setEditingTask(task);
    setTaskForm({
      title: task.title,
      reward: task.reward,
      time_estimate: task.time_estimate,
      category: task.category,
      icon: task.icon,
      link: task.link || '',
      wait_time: task.wait_time || 0,
      expiry_hours: 0
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteTask = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'tasks', id));
      showNotification('Task deleted successfully');
    } catch (err) {
      showNotification('Failed to delete task', 'error');
    }
  };

  const handleBulkDeleteTasks = async () => {
    if (selectedTasks.length === 0) return;
    
    try {
      const batch = writeBatch(db);
      selectedTasks.forEach(id => {
        batch.delete(doc(db, 'tasks', id));
      });
      await batch.commit();
      setSelectedTasks([]);
      showNotification('Selected tasks deleted');
    } catch (err) {
      showNotification('Bulk delete failed', 'error');
    }
  };

  const toggleTaskSelection = (id: string) => {
    setSelectedTasks(prev => 
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  };

  const handleAddAd = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await addDoc(collection(db, 'ads'), {
        ...adForm,
        is_active: true,
        created_at: serverTimestamp()
      });
      setAdForm({ placement: 'main_game', code: '', device_targeting: 'both' });
      showNotification('Ad published');
    } catch (err) {
      showNotification('Publish failed', 'error');
    }
  };

  const handleDeleteAd = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'ads', id));
      showNotification('Ad deleted');
    } catch (err) {
      showNotification('Delete failed', 'error');
    }
  };

  const sidebarItems = [
    { id: 'analytics', icon: TrendingUp, label: 'Analytics' },
    { id: 'users', icon: Users, label: 'Users' },
    { id: 'tasks', icon: ClipboardList, label: 'Tasks' },
    { id: 'withdrawals', icon: Wallet, label: 'Withdrawals' },
    { id: 'coupons', icon: Ticket, label: 'Coupons' },
    { id: 'ads', icon: Megaphone, label: 'Ads' },
    { id: 'settings', icon: Settings, label: 'Settings' },
  ];

  return (
    <div className="fixed inset-0 z-[200] bg-dark-slate flex overflow-hidden">
      {/* Mobile Sidebar Toggle */}
      <div className="lg:hidden fixed bottom-4 right-4 z-[250]">
        <button 
          onClick={() => setShowMobileMenu(!showMobileMenu)}
          className="p-4 bg-primary text-white rounded-full shadow-lg"
        >
          {showMobileMenu ? <X /> : <Settings />}
        </button>
      </div>

      {/* Sidebar */}
      <div className={`${showMobileMenu ? 'translate-x-0' : '-translate-x-full'} lg:translate-x-0 fixed lg:static inset-y-0 left-0 w-48 glass border-r border-white/10 flex flex-col z-[240] transition-transform duration-300`}>
        <div className="p-4 border-b border-white/10">
          <h1 className="text-xl font-display font-bold">TeleX <span className="text-primary">Admin</span></h1>
        </div>
        
        <nav className="flex-1 p-2 space-y-1">
          {sidebarItems.map((item) => (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg transition-all ${
                activeTab === item.id 
                  ? 'bg-primary text-white shadow-lg shadow-primary/20' 
                  : 'text-white/60 hover:text-white hover:bg-white/5'
              }`}
            >
              <item.icon size={16} />
              <span className="font-medium text-sm">{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="p-2 border-t border-white/10">
          <button 
            onClick={onLogout}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-red-400 hover:bg-red-400/10 transition-all text-sm"
          >
            <LogOut size={16} />
            <span className="font-medium">Logout</span>
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto bg-dark-slate/50 p-4">
        <header className="flex items-center justify-between mb-4">
          <h2 className="text-2xl font-display font-bold capitalize">{activeTab}</h2>
          <div className="flex items-center gap-4">
            <div className="bg-white/5 px-3 py-1 rounded-lg border border-white/10 text-xs text-white/60">
              Last update: {new Date().toLocaleTimeString()}
            </div>
          </div>
        </header>

        <AnimatePresence mode="wait">
          {notification && (
            <motion.div 
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className={`fixed top-4 right-4 z-[300] px-4 py-2 rounded-xl shadow-xl font-bold text-sm ${
                notification.type === 'success' ? 'bg-accent text-white' : 'bg-red-500 text-white'
              }`}
            >
              {notification.message}
            </motion.div>
          )}

          {activeTab === 'analytics' && (
            <motion.div 
              key="analytics"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-8"
            >
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="glass p-4 rounded-2xl border border-white/10">
                  <div className="flex items-center justify-between mb-2">
                    <div className="p-2 bg-primary/20 rounded-lg text-primary"><Users size={20} /></div>
                    <span className="text-accent text-xs font-bold">+12%</span>
                  </div>
                  <h3 className="text-white/60 text-xs font-medium">Total Users</h3>
                  <p className="text-2xl font-bold">{stats?.totalUsers || 0}</p>
                </div>
                <div className="glass p-4 rounded-2xl border border-white/10">
                  <div className="flex items-center justify-between mb-2">
                    <div className="p-2 bg-secondary/20 rounded-lg text-secondary"><DollarSign size={20} /></div>
                    <span className="text-accent text-xs font-bold">+5%</span>
                  </div>
                  <h3 className="text-white/60 text-xs font-medium">Total Coins Distributed</h3>
                  <p className="text-2xl font-bold">{stats?.totalCoins.toLocaleString() || 0}</p>
                </div>
                <div className="glass p-4 rounded-2xl border border-white/10">
                  <div className="flex items-center justify-between mb-2">
                    <div className="p-2 bg-accent/20 rounded-lg text-accent"><Activity size={20} /></div>
                    <span className="text-accent text-xs font-bold">Live</span>
                  </div>
                  <h3 className="text-white/60 text-xs font-medium">Active Tasks</h3>
                  <p className="text-2xl font-bold">{stats?.activeTasks || 0}</p>
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === 'users' && (
            <motion.div key="users" className="glass rounded-2xl border border-white/10 overflow-hidden overflow-x-auto">
              <table className="w-full text-left text-sm min-w-[700px]">
                <thead className="bg-white/5 border-b border-white/10">
                  <tr>
                    <th className="px-4 py-3 font-bold text-xs text-white/60 uppercase tracking-wider">User</th>
                    <th className="px-4 py-3 font-bold text-xs text-white/60 uppercase tracking-wider">Balance</th>
                    <th className="px-4 py-3 font-bold text-xs text-white/60 uppercase tracking-wider">Status</th>
                    <th className="px-4 py-3 font-bold text-xs text-white/60 uppercase tracking-wider">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {users.map((user) => (
                    <tr key={user.id} className="hover:bg-white/5 transition-colors">
                      <td className="px-4 py-2">
                        <div className="flex flex-col">
                          <span className="font-bold">{user.username}</span>
                          <span className="text-[10px] text-white/40">{user.id}</span>
                        </div>
                      </td>
                      <td className="px-4 py-2">
                        <div className="flex items-center gap-1">
                          <span className="font-bold text-primary">{user.balance.toLocaleString()}</span>
                          <span className="text-[10px] text-white/40">TLX</span>
                        </div>
                      </td>
                      <td className="px-4 py-2">
                        {user.is_blocked ? (
                          <span className="px-2 py-0.5 bg-red-400/10 text-red-400 rounded-full text-[10px] font-bold">Blocked</span>
                        ) : (
                          <span className="px-2 py-0.5 bg-accent/10 text-accent rounded-full text-[10px] font-bold">Active</span>
                        )}
                      </td>
                      <td className="px-4 py-2">
                        <div className="flex items-center gap-1">
                          <button 
                            onClick={() => handleUserAction(user.id, 'add', 100)}
                            className="p-1.5 bg-accent/10 text-accent rounded-lg hover:bg-accent/20"
                            title="Add Coins"
                          >
                            <Plus size={14} />
                          </button>
                          <button 
                            onClick={() => handleUserAction(user.id, 'deduct', 100)}
                            className="p-1.5 bg-red-400/10 text-red-400 rounded-lg hover:bg-red-400/20"
                            title="Deduct Coins"
                          >
                            <Minus size={14} />
                          </button>
                          {user.is_blocked ? (
                            <button 
                              onClick={() => handleUserAction(user.id, 'unblock')}
                              className="p-1.5 bg-white/10 text-white rounded-lg hover:bg-white/20"
                              title="Unblock"
                            >
                              <Check size={14} />
                            </button>
                          ) : (
                            <button 
                              onClick={() => handleUserAction(user.id, 'block', 0, 'Violation of terms')}
                              className="p-1.5 bg-red-400/10 text-red-400 rounded-lg hover:bg-red-400/20"
                              title="Block"
                            >
                              <ShieldAlert size={14} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </motion.div>
          )}

          {activeTab === 'tasks' && (
            <motion.div key="tasks" className="space-y-4">
              <form onSubmit={handleAddTask} className="glass p-4 rounded-2xl border border-white/10 grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-3 items-end">
                <div className="lg:col-span-2">
                  <label className="block text-[10px] font-bold text-white/40 uppercase mb-1">Task Title</label>
                  <input 
                    type="text" 
                    value={taskForm.title}
                    onChange={(e) => setTaskForm({...taskForm, title: e.target.value})}
                    className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:border-primary"
                    placeholder="Follow on Instagram"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-white/40 uppercase mb-1">Reward (TLX)</label>
                  <input 
                    type="number" 
                    value={taskForm.reward || ''}
                    onChange={(e) => setTaskForm({...taskForm, reward: parseInt(e.target.value) || 0})}
                    className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:border-primary"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-white/40 uppercase mb-1">Time Estimate</label>
                  <input 
                    type="text" 
                    value={taskForm.time_estimate}
                    onChange={(e) => setTaskForm({...taskForm, time_estimate: e.target.value})}
                    className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:border-primary"
                    placeholder="1 min"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-white/40 uppercase mb-1">Category</label>
                  <select 
                    value={taskForm.category}
                    onChange={(e) => setTaskForm({...taskForm, category: e.target.value})}
                    className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:border-primary"
                  >
                    <option value="Social Media">Social Media</option>
                    <option value="Video Watch">Video Watch</option>
                    <option value="Surveys">Surveys</option>
                    <option value="Downloads">Downloads</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-white/40 uppercase mb-1">Link (Optional)</label>
                  <input 
                    type="url" 
                    value={taskForm.link}
                    onChange={(e) => setTaskForm({...taskForm, link: e.target.value})}
                    className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:border-primary"
                    placeholder="https://..."
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-white/40 uppercase mb-1">Wait Timer (Sec)</label>
                  <input 
                    type="number" 
                    value={taskForm.wait_time || ''}
                    onChange={(e) => setTaskForm({...taskForm, wait_time: parseInt(e.target.value) || 0})}
                    className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:border-primary"
                    placeholder="0"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-white/40 uppercase mb-1">Expiry (Hours)</label>
                  <input 
                    type="number" 
                    value={taskForm.expiry_hours || ''}
                    onChange={(e) => setTaskForm({...taskForm, expiry_hours: parseInt(e.target.value) || 0})}
                    className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:border-primary"
                    placeholder="0 = Never"
                  />
                </div>
                <button type="submit" className="gradient-bg py-1.5 rounded-lg font-bold text-sm flex items-center justify-center gap-2">
                  {editingTask ? <Check size={16} /> : <Plus size={16} />} 
                  {editingTask ? 'Update Task' : 'Add Task'}
                </button>
                {editingTask && (
                  <button 
                    type="button" 
                    onClick={() => {
                      setEditingTask(null);
                      setTaskForm({ title: '', reward: 0, time_estimate: '', category: 'Social Media', icon: 'Star', link: '', wait_time: 0, expiry_hours: 0 });
                    }}
                    className="bg-white/5 py-1.5 rounded-lg font-bold text-sm"
                  >
                    Cancel
                  </button>
                )}
              </form>

              <div className="glass rounded-2xl border border-white/10 overflow-hidden overflow-x-auto">
                <div className="p-2 bg-white/5 border-b border-white/10 flex items-center justify-between min-w-[600px]">
                  <div className="text-[10px] text-white/60">
                    {selectedTasks.length} tasks selected
                  </div>
                  {selectedTasks.length > 0 && (
                    <button 
                      onClick={handleBulkDeleteTasks}
                      className="flex items-center gap-1.5 px-3 py-1 bg-red-400/10 text-red-400 rounded-lg hover:bg-red-400/20 transition-all text-[10px] font-bold"
                    >
                      <Trash2 size={12} /> Delete Selected
                    </button>
                  )}
                </div>
                <table className="w-full text-left text-xs min-w-[800px]">
                  <thead className="bg-white/5 border-b border-white/10">
                    <tr>
                      <th className="px-4 py-2 w-8">
                        <input 
                          type="checkbox" 
                          onChange={(e) => {
                            if (e.target.checked) setSelectedTasks(tasks.map(t => t.id));
                            else setSelectedTasks([]);
                          }}
                          checked={selectedTasks.length === tasks.length && tasks.length > 0}
                          className="rounded border-white/10 bg-white/5 text-primary focus:ring-primary"
                        />
                      </th>
                      <th className="px-4 py-2 font-bold text-[10px] text-white/60 uppercase tracking-wider">Task</th>
                      <th className="px-4 py-2 font-bold text-[10px] text-white/60 uppercase tracking-wider">Reward</th>
                      <th className="px-4 py-2 font-bold text-[10px] text-white/60 uppercase tracking-wider">Category</th>
                      <th className="px-4 py-2 font-bold text-[10px] text-white/60 uppercase tracking-wider">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {tasks.map((t) => (
                      <tr key={t.id} className="hover:bg-white/5 transition-colors">
                        <td className="px-4 py-2">
                          <input 
                            type="checkbox" 
                            checked={selectedTasks.includes(t.id)}
                            onChange={() => toggleTaskSelection(t.id)}
                            className="rounded border-white/10 bg-white/5 text-primary focus:ring-primary"
                          />
                        </td>
                        <td className="px-4 py-2">
                          <div className="flex flex-col">
                            <span className="font-bold">{t.title}</span>
                            <div className="flex items-center gap-2 text-[10px] text-white/40">
                              <span>{t.time_estimate}</span>
                              {t.wait_time ? <span className="text-accent">Wait: {t.wait_time}s</span> : null}
                              {t.expires_at ? <span className="text-red-400">Expires: {new Date(t.expires_at).toLocaleString()}</span> : null}
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-2 text-primary font-bold">{t.reward} TLX</td>
                        <td className="px-4 py-2 text-white/60">{t.category}</td>
                        <td className="px-4 py-2">
                          <div className="flex items-center gap-2">
                            <button 
                              onClick={() => handleEditTask(t)}
                              className="p-1 text-accent hover:bg-accent/10 rounded-lg"
                              title="Edit"
                            >
                              <Edit2 size={14} />
                            </button>
                            <button 
                              onClick={() => handleDeleteTask(t.id)}
                              className="p-1 text-red-400 hover:bg-red-400/10 rounded-lg"
                              title="Delete"
                            >
                              <Trash2 size={14} />
                            </button>
                            {t.link && (
                              <a 
                                href={t.link} 
                                target="_blank" 
                                rel="noopener noreferrer"
                                className="p-1 text-accent hover:bg-accent/10 rounded-lg"
                                title="Open Link"
                              >
                                <ExternalLink size={14} />
                              </a>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </motion.div>
          )}

          {activeTab === 'withdrawals' && (
            <motion.div key="withdrawals" className="glass rounded-2xl border border-white/10 overflow-hidden overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[600px]">
                <thead className="bg-white/5 border-b border-white/10">
                  <tr>
                    <th className="px-4 py-2 font-bold text-[10px] text-white/60 uppercase tracking-wider">User</th>
                    <th className="px-4 py-2 font-bold text-[10px] text-white/60 uppercase tracking-wider">Amount</th>
                    <th className="px-4 py-2 font-bold text-[10px] text-white/60 uppercase tracking-wider">Method</th>
                    <th className="px-4 py-2 font-bold text-[10px] text-white/60 uppercase tracking-wider">Status</th>
                    <th className="px-4 py-2 font-bold text-[10px] text-white/60 uppercase tracking-wider">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {withdrawals.map((w) => (
                    <tr key={w.id} className="hover:bg-white/5 transition-colors">
                      <td className="px-4 py-2">
                        <div className="flex flex-col">
                          <span className="font-bold">{w.username}</span>
                          <span className="text-[10px] text-white/40">{w.address}</span>
                        </div>
                      </td>
                      <td className="px-4 py-2 font-bold text-primary">{w.amount.toLocaleString()} TLX</td>
                      <td className="px-4 py-2">{w.method}</td>
                      <td className="px-4 py-2">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          w.status === 'pending' ? 'bg-warning/10 text-warning' :
                          w.status === 'approved' ? 'bg-accent/10 text-accent' :
                          'bg-red-400/10 text-red-400'
                        }`}>
                          {w.status}
                        </span>
                      </td>
                      <td className="px-4 py-2">
                        {w.status === 'pending' && (
                          <div className="flex items-center gap-1">
                            <button 
                              onClick={() => handleWithdrawalAction(w.id, 'approved')}
                              className="p-1 bg-accent/10 text-accent rounded-lg hover:bg-accent/20"
                            >
                              <Check size={14} />
                            </button>
                            <button 
                              onClick={() => handleWithdrawalAction(w.id, 'rejected')}
                              className="p-1 bg-red-400/10 text-red-400 rounded-lg hover:bg-red-400/20"
                            >
                              <X size={14} />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </motion.div>
          )}

          {activeTab === 'coupons' && (
            <motion.div key="coupons" className="space-y-4">
              <form onSubmit={handleAddCoupon} className="glass p-4 rounded-2xl border border-white/10 grid grid-cols-1 md:grid-cols-5 gap-3 items-end">
                <div>
                  <label className="block text-[10px] font-bold text-white/40 uppercase mb-1">Code</label>
                  <input 
                    type="text" 
                    value={couponForm.code}
                    onChange={(e) => setCouponForm({...couponForm, code: e.target.value.toUpperCase()})}
                    className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:border-primary"
                    placeholder="WELCOME100"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-white/40 uppercase mb-1">Reward (TLX)</label>
                  <input 
                    type="number" 
                    value={couponForm.reward || ''}
                    onChange={(e) => setCouponForm({...couponForm, reward: parseInt(e.target.value) || 0})}
                    className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:border-primary"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-white/40 uppercase mb-1">Limit</label>
                  <input 
                    type="number" 
                    value={couponForm.usage_limit || ''}
                    onChange={(e) => setCouponForm({...couponForm, usage_limit: parseInt(e.target.value) || 0})}
                    className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:border-primary"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-white/40 uppercase mb-1">Expiry (Optional)</label>
                  <input 
                    type="date" 
                    value={couponForm.expiry_date}
                    onChange={(e) => setCouponForm({...couponForm, expiry_date: e.target.value})}
                    className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:border-primary"
                  />
                </div>
                <button type="submit" className="gradient-bg py-1.5 rounded-lg font-bold text-sm flex items-center justify-center gap-2">
                  <Plus size={16} /> Create Coupon
                </button>
              </form>

              <div className="glass rounded-2xl border border-white/10 overflow-hidden overflow-x-auto">
                <table className="w-full text-left text-xs min-w-[600px]">
                  <thead className="bg-white/5 border-b border-white/10">
                    <tr>
                      <th className="px-4 py-2 font-bold text-[10px] text-white/60 uppercase tracking-wider">Code</th>
                      <th className="px-4 py-2 font-bold text-[10px] text-white/60 uppercase tracking-wider">Reward</th>
                      <th className="px-4 py-2 font-bold text-[10px] text-white/60 uppercase tracking-wider">Usage</th>
                      <th className="px-4 py-2 font-bold text-[10px] text-white/60 uppercase tracking-wider">Expiry</th>
                      <th className="px-4 py-2 font-bold text-[10px] text-white/60 uppercase tracking-wider">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {coupons.map((c) => (
                      <tr key={c.id} className="hover:bg-white/5 transition-colors">
                        <td className="px-4 py-2 font-bold">{c.code}</td>
                        <td className="px-4 py-2 text-primary font-bold">{c.reward} TLX</td>
                        <td className="px-4 py-2">
                          {c.used_count} / {c.usage_limit}
                        </td>
                        <td className="px-4 py-2 text-white/40">
                          {c.expiry_date ? new Date(c.expiry_date).toLocaleDateString() : 'No expiry'}
                        </td>
                        <td className="px-4 py-2">
                          <button 
                            onClick={() => handleDeleteCoupon(c.id)}
                            className="p-1 text-red-400 hover:bg-red-400/10 rounded-lg"
                          >
                            <Trash2 size={16} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </motion.div>
          )}

          {activeTab === 'ads' && (
            <motion.div key="ads" className="space-y-6">
              {/* Add Ad Form */}
              <form onSubmit={handleAddAd} className="glass p-4 rounded-2xl border border-white/10 space-y-3">
                <h3 className="text-sm font-bold text-white/60 uppercase tracking-wider">Create New Ad / Injection</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold text-white/40 uppercase mb-1">Placement</label>
                    <select 
                      value={adForm.placement}
                      onChange={(e) => setAdForm({...adForm, placement: e.target.value})}
                      className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:border-primary"
                    >
                      <option value="main_game">Main Game Section</option>
                      <option value="task_section">Task Section</option>
                      <option value="withdrawal_section">Withdrawal Section</option>
                      <option value="global_header">Global Header</option>
                      <option value="global_footer">Global Footer</option>
                      <option value="head_injection">Head Injection (Script/Meta)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-white/40 uppercase mb-1">Targeting</label>
                    <select 
                      value={adForm.device_targeting}
                      onChange={(e) => setAdForm({...adForm, device_targeting: e.target.value})}
                      className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:border-primary"
                    >
                      <option value="both">Both</option>
                      <option value="mobile">Mobile</option>
                      <option value="desktop">Desktop</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-white/40 uppercase mb-1">Ad Code (HTML/JS)</label>
                  <textarea 
                    value={adForm.code}
                    onChange={(e) => setAdForm({...adForm, code: e.target.value})}
                    className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:border-primary min-h-[100px] font-mono"
                    placeholder="<script>...</script>"
                    required
                  />
                </div>
                <button type="submit" className="w-full gradient-bg py-2 rounded-lg font-bold text-sm flex items-center justify-center gap-2">
                  <Megaphone size={16} /> Publish Ad / Injection
                </button>
              </form>

              {/* Head Injections Section */}
              <div className="space-y-3">
                <h3 className="text-sm font-bold text-accent uppercase tracking-wider flex items-center gap-2">
                  <Code size={16} /> Head Injections
                </h3>
                <div className="grid grid-cols-1 gap-3">
                  {ads.filter(ad => ad.placement === 'head_injection').map((ad) => (
                    <div key={ad.id} className="glass p-3 rounded-xl border border-accent/20 flex items-center justify-between">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="px-1.5 py-0.5 bg-accent/20 text-accent rounded text-[8px] font-bold uppercase">
                            HEAD INJECTION
                          </span>
                          <span className="text-[8px] text-white/40 uppercase">{ad.device_targeting}</span>
                        </div>
                        <p className="text-xs font-mono text-white/40 truncate">{ad.code}</p>
                      </div>
                      <button 
                        onClick={() => handleDeleteAd(ad.id)}
                        className="p-1.5 text-red-400 hover:bg-red-400/10 rounded-lg ml-4"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  ))}
                  {ads.filter(ad => ad.placement === 'head_injection').length === 0 && (
                    <div className="p-4 text-center text-white/20 text-xs border border-dashed border-white/10 rounded-xl">
                      No head injections active
                    </div>
                  )}
                </div>
              </div>

              {/* Regular Ads Section */}
              <div className="space-y-3">
                <h3 className="text-sm font-bold text-white/60 uppercase tracking-wider flex items-center gap-2">
                  <Megaphone size={16} /> Regular Ad Placements
                </h3>
                <div className="grid grid-cols-1 gap-3">
                  {ads.filter(ad => ad.placement !== 'head_injection').map((ad) => (
                    <div key={ad.id} className="glass p-3 rounded-xl border border-white/10 flex items-center justify-between">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="px-1.5 py-0.5 bg-primary/20 text-primary rounded text-[8px] font-bold uppercase">
                            {ad.placement}
                          </span>
                          <span className="text-[8px] text-white/40 uppercase">{ad.device_targeting}</span>
                        </div>
                        <p className="text-xs font-mono text-white/40 truncate">{ad.code}</p>
                      </div>
                      <button 
                        onClick={() => handleDeleteAd(ad.id)}
                        className="p-1.5 text-red-400 hover:bg-red-400/10 rounded-lg ml-4"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  ))}
                  {ads.filter(ad => ad.placement !== 'head_injection').length === 0 && (
                    <div className="p-4 text-center text-white/20 text-xs border border-dashed border-white/10 rounded-xl">
                      No regular ads active
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === 'settings' && (
            <motion.div key="settings" className="glass p-4 rounded-2xl border border-white/10 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-bold mb-1">Withdrawal System</h3>
                  <p className="text-white/60 text-xs">Enable or disable user withdrawals globally</p>
                </div>
                <button 
                  onClick={() => handleSettingUpdate('withdrawals_enabled', settings.withdrawals_enabled === 'true' ? 'false' : 'true')}
                  className={`w-10 h-6 rounded-full relative transition-colors ${
                    settings.withdrawals_enabled === 'true' ? 'bg-accent' : 'bg-white/10'
                  }`}
                >
                  <div className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-all ${
                    settings.withdrawals_enabled === 'true' ? 'left-5' : 'left-1'
                  }`} />
                </button>
              </div>

              <div className="space-y-3">
                <h3 className="text-lg font-bold">Withdrawal Limits</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold text-white/40 uppercase mb-1">Minimum Withdrawal (TLX)</label>
                    <input 
                      type="number" 
                      value={settings.min_withdrawal}
                      onChange={(e) => handleSettingUpdate('min_withdrawal', e.target.value)}
                      className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:border-primary"
                    />
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

export default AdminDashboard;
