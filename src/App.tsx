import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Coins, ClipboardList, Gamepad2, Gift, Ticket, Wallet, 
  ChevronRight, Star, Clock, CheckCircle2, AlertCircle, 
  TrendingUp, Users, Zap, Flame, Sparkles, ExternalLink
} from 'lucide-react';
import Navbar from './components/Navbar';
import AdminButton from './components/AdminButton';
import AdminDashboard from './components/AdminDashboard';
import AdZone from './components/AdZone';
import Profile from './components/Profile';
import SpinWheel from './components/games/SpinWheel';
import MemoryMatch from './components/games/MemoryMatch';
import NumberGuess from './components/games/NumberGuess';
import Mines from './components/games/Mines';
import { User, Task, Ad, Stats } from './types';

export default function App() {
  const [activeTab, setActiveTab] = useState('home');
  const [user, setUser] = useState<User | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [ads, setAds] = useState<Ad[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [settings, setSettings] = useState<any>({});
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [couponCode, setCouponCode] = useState('');
  const [loading, setLoading] = useState(true);
  const [notification, setNotification] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [showAdminButton, setShowAdminButton] = useState(false);
  const [clickedTasks, setClickedTasks] = useState<number[]>([]);
  const [taskTimers, setTaskTimers] = useState<Record<number, number>>({});

  useEffect(() => {
    const interval = setInterval(() => {
      setTaskTimers(prev => {
        const next = { ...prev };
        let changed = false;
        Object.keys(next).forEach(id => {
          const taskId = parseInt(id);
          if (next[taskId] > 0) {
            next[taskId] -= 1;
            changed = true;
          }
        });
        return changed ? next : prev;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const handleTaskLinkClick = (task: Task) => {
    setClickedTasks(prev => [...new Set([...prev, task.id])]);
    if (task.wait_time && task.wait_time > 0) {
      setTaskTimers(prev => ({ ...prev, [task.id]: task.wait_time || 0 }));
    }
  };

  useEffect(() => {
    initUser();
    fetchInitialData();
  }, []);

  // Head Injection Ads
  useEffect(() => {
    // Remove previously injected nodes
    const oldInjections = document.head.querySelectorAll('[data-injected="true"]');
    oldInjections.forEach(node => node.remove());

    const headAds = ads.filter(ad => ad.placement === 'head_injection');
    headAds.forEach(ad => {
      const div = document.createElement('div');
      div.innerHTML = ad.code;
      Array.from(div.childNodes).forEach(node => {
        if (node.nodeType === Node.ELEMENT_NODE) {
          const el = node as HTMLElement;
          const clone = el.cloneNode(true) as HTMLElement;
          clone.setAttribute('data-injected', 'true');

          if (el.tagName === 'SCRIPT') {
            const script = document.createElement('script');
            script.setAttribute('data-injected', 'true');
            Array.from(el.attributes).forEach(attr => script.setAttribute(attr.name, attr.value));
            script.innerHTML = el.innerHTML;
            document.head.appendChild(script);
          } else {
            document.head.appendChild(clone);
          }
        }
      });
    });
  }, [ads]);

  const initUser = async () => {
    let userId = localStorage.getItem('telex_user_id');
    if (!userId) {
      userId = Math.random().toString(36).substring(2, 15);
      localStorage.setItem('telex_user_id', userId);
    }

    try {
      const res = await fetch('/api/user/init', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId }),
      });
      const userData = await res.json();
      setUser(userData);
    } catch (err) {
      console.error('Failed to init user', err);
    }
  };

  const fetchInitialData = async () => {
    try {
      const [tRes, aRes, sRes, setRes] = await Promise.all([
        fetch('/api/tasks'),
        fetch('/api/ads'),
        fetch('/api/stats'),
        fetch('/api/settings')
      ]);
      setTasks(await tRes.json());
      setAds(await aRes.json());
      setStats(await sRes.json());
      setSettings(await setRes.json());
    } catch (err) {
      console.error('Failed to fetch initial data', err);
    }
    setLoading(false);
  };

  const showNotification = (message: string, type: 'success' | 'error' = 'success') => {
    setNotification({ message, type });
    setTimeout(() => setNotification(null), 3000);
  };

  const handleTaskComplete = async (taskId: number) => {
    if (!user) return;
    try {
      const res = await fetch('/api/tasks/complete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.id, taskId }),
      });
      const data = await res.json();
      if (data.success) {
        showNotification(`Earned ${data.reward} TLX!`, 'success');
        initUser(); // Refresh user balance
      } else {
        showNotification(data.error, 'error');
      }
    } catch (err) {
      showNotification('Failed to complete task', 'error');
    }
  };

  const handleGamePlay = async (cost: number) => {
    if (!user) return false;
    try {
      const res = await fetch('/api/games/play', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.id, cost }),
      });
      
      if (!res.ok) {
        const error = await res.json();
        showNotification(error.error, 'error');
        return false;
      }
      
      initUser();
      return true;
    } catch (err) {
      console.error('Failed to handle game play', err);
      return false;
    }
  };

  const handleGameWin = async (reward: number, gameName: string) => {
    if (!user) return;
    try {
      // Add reward
      await fetch('/api/games/reward', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.id, reward, gameName }),
      });
      
      initUser();
      if (reward > 0) showNotification(`Won ${reward} TLX in ${gameName}!`, 'success');
    } catch (err) {
      console.error('Failed to handle game result', err);
    }
  };

  const handleDailyClaim = async () => {
    if (!user) return;
    try {
      const res = await fetch('/api/daily-bonus/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.id }),
      });
      const data = await res.json();
      if (data.success) {
        showNotification(`Claimed ${data.reward} TLX! Streak: ${data.streak}`, 'success');
        initUser();
      } else {
        showNotification(data.error, 'error');
      }
    } catch (err) {
      showNotification('Failed to claim daily bonus', 'error');
    }
  };

  const handleCouponRedeem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !couponCode) return;
    try {
      const res = await fetch('/api/coupons/redeem', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.id, code: couponCode }),
      });
      const data = await res.json();
      if (data.success) {
        showNotification(`Coupon redeemed! Earned ${data.reward} TLX`, 'success');
        setCouponCode('');
        initUser();
      } else {
        showNotification(data.error, 'error');
      }
    } catch (err) {
      showNotification('Failed to redeem coupon', 'error');
    }
  };

  const handleWithdrawal = async (e: React.FormEvent) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget as HTMLFormElement);
    const amount = parseInt(formData.get('amount') as string);
    const method = formData.get('method') as string;
    const address = formData.get('address') as string;

    if (!user) return;
    try {
      const res = await fetch('/api/withdraw', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.id, amount, method, address }),
      });
      const data = await res.json();
      if (data.success) {
        showNotification('Withdrawal request submitted!', 'success');
        initUser();
      } else {
        showNotification(data.error, 'error');
      }
    } catch (err) {
      showNotification('Failed to submit withdrawal', 'error');
    }
  };

  if (loading) {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-dark-slate">
        <div className="flex flex-col items-center gap-4">
          <div className="w-16 h-16 border-4 border-primary border-t-transparent rounded-full animate-spin" />
          <p className="text-white/60 font-medium animate-pulse">Loading TeleX...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen pb-24 md:pb-0 pt-20">
      <Navbar 
        activeTab={activeTab} 
        setActiveTab={setActiveTab} 
        balance={user?.balance || 0} 
        settings={settings} 
        onAdminTrigger={() => setShowAdminButton(true)}
      />
      
      <main className="max-w-7xl mx-auto px-4 py-8">
        <AnimatePresence mode="wait">
          {activeTab === 'home' && (
            <motion.div 
              key="home"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-12"
            >
              {/* Hero Section */}
              <section className="text-center space-y-6 py-12">
                <motion.h1 
                  initial={{ scale: 0.9 }}
                  animate={{ scale: 1 }}
                  className="text-5xl md:text-8xl font-display font-bold tracking-tighter"
                >
                  TeleX <span className="gradient-text">(TLX)</span>
                </motion.h1>
                <p className="text-xl md:text-2xl text-white/60 max-w-2xl mx-auto">
                  The ultimate gamified crypto-earning platform. Complete tasks, play games, and withdraw real rewards.
                </p>
                <div className="flex flex-wrap justify-center gap-4">
                  <button onClick={() => setActiveTab('tasks')} className="gradient-bg px-8 py-4 rounded-2xl font-bold text-lg shadow-xl shadow-primary/20 hover:scale-105 transition-all">
                    Start Earning
                  </button>
                  <button onClick={() => setActiveTab('games')} className="glass px-8 py-4 rounded-2xl font-bold text-lg hover:bg-white/10 transition-all">
                    Play Games
                  </button>
                </div>
              </section>

              {/* Stats Ticker */}
              <div className="flex justify-center">
                <div className="glass p-6 rounded-3xl border border-white/10 flex items-center gap-4 max-w-sm w-full">
                  <div className="p-4 bg-accent/20 rounded-2xl text-accent"><Zap size={28} /></div>
                  <div>
                    <p className="text-white/40 text-sm font-bold uppercase tracking-wider">Active Tasks</p>
                    <p className="text-2xl font-bold">{stats?.activeTasks}</p>
                  </div>
                </div>
              </div>

              <AdZone placement="global_header" ads={ads} />
            </motion.div>
          )}

          {activeTab === 'tasks' && (
            <motion.div 
              key="tasks"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-8"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-4xl font-display font-bold">Available <span className="gradient-text">Tasks</span></h2>
                <div className="flex items-center gap-2 text-white/40 text-sm font-bold">
                  <TrendingUp size={16} />
                  <span>Updated 5m ago</span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {tasks.map((task) => (
                  <motion.div 
                    key={task.id}
                    whileHover={{ y: -5 }}
                    className="glass p-6 rounded-3xl border border-white/10 relative overflow-hidden group"
                  >
                    <div className="absolute top-0 right-0 w-24 h-24 bg-primary/5 rounded-full -mr-12 -mt-12 blur-2xl group-hover:bg-primary/10 transition-all" />
                    
                    <div className="flex items-start justify-between mb-6">
                      <div className="p-3 bg-white/5 rounded-2xl border border-white/10 text-primary">
                        <Star size={24} />
                      </div>
                      <span className="px-3 py-1 bg-primary/10 text-primary rounded-full text-xs font-bold uppercase tracking-wider">
                        {task.category}
                      </span>
                    </div>

                    <h3 className="text-xl font-bold mb-2">{task.title}</h3>
                    
                    <div className="flex items-center gap-4 mb-6 text-white/60 text-sm">
                      <div className="flex items-center gap-1">
                        <Clock size={14} />
                        <span>{task.time_estimate}</span>
                      </div>
                      <div className="flex items-center gap-1 text-accent font-bold">
                        <Coins size={14} />
                        <span>+{task.reward} TLX</span>
                      </div>
                    </div>

                    <div className="space-y-3">
                      {task.link && (
                        <a 
                          href={task.link} 
                          target="_blank" 
                          rel="noopener noreferrer"
                          onClick={() => handleTaskLinkClick(task)}
                          className="w-full py-3 rounded-xl bg-accent/10 border border-accent/20 text-accent font-bold hover:bg-accent hover:text-white transition-all flex items-center justify-center gap-2"
                        >
                          <ExternalLink size={18} />
                          {task.wait_time && task.wait_time > 0 ? `Open & Wait ${task.wait_time}s` : 'Go to Task'}
                        </a>
                      )}

                      <button 
                        onClick={() => handleTaskComplete(task.id)}
                        disabled={task.link ? (!clickedTasks.includes(task.id) || (taskTimers[task.id] > 0)) : false}
                        className={`w-full py-3 rounded-xl border font-bold transition-all flex items-center justify-center gap-2 group ${
                          task.link && (!clickedTasks.includes(task.id) || (taskTimers[task.id] > 0))
                            ? 'bg-white/5 border-white/10 text-white/20 cursor-not-allowed'
                            : 'bg-white/5 border-white/10 hover:bg-primary hover:border-primary text-white'
                        }`}
                      >
                        {taskTimers[task.id] > 0 ? (
                          <span className="flex items-center gap-2">
                            <Clock size={18} className="animate-pulse" />
                            Wait {taskTimers[task.id]}s...
                          </span>
                        ) : (
                          <>
                            Complete Task
                            <ChevronRight size={18} className="group-hover:translate-x-1 transition-transform" />
                          </>
                        )}
                      </button>
                    </div>
                  </motion.div>
                ))}
              </div>

              <AdZone placement="task_section" ads={ads} />
            </motion.div>
          )}

          {activeTab === 'games' && (
            <motion.div 
              key="games"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="space-y-12"
            >
              <div className="text-center space-y-4">
                <h2 className="text-5xl font-display font-bold">Play & <span className="gradient-text">Earn</span></h2>
                <p className="text-white/60">Risk some coins for a chance to win big!</p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                <SpinWheel onWin={(r) => initUser()} balance={user?.balance || 0} showNotification={showNotification} />
                <MemoryMatch onWin={(r) => handleGameWin(r, 'Memory Match')} onPlay={() => handleGamePlay(20)} balance={user?.balance || 0} />
                <div className="lg:col-span-2">
                  <Mines onWin={(r) => initUser()} balance={user?.balance || 0} showNotification={showNotification} />
                </div>
                <div className="lg:col-span-2">
                  <NumberGuess onWin={(r) => handleGameWin(r, 'Number Guess')} onPlay={() => handleGamePlay(15)} balance={user?.balance || 0} />
                </div>
              </div>

              <AdZone placement="main_game" ads={ads} />
            </motion.div>
          )}

          {activeTab === 'daily' && (
            <motion.div 
              key="daily"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="max-w-2xl mx-auto space-y-8"
            >
              <div className="glass p-12 rounded-[2.5rem] border border-white/10 text-center relative overflow-hidden">
                <div className="absolute top-0 left-0 w-full h-2 gradient-bg" />
                <div className="absolute -top-24 -left-24 w-64 h-64 bg-primary/10 rounded-full blur-3xl" />
                <div className="absolute -bottom-24 -right-24 w-64 h-64 bg-secondary/10 rounded-full blur-3xl" />

                <div className="relative z-10 space-y-8">
                  <div className="w-24 h-24 gradient-bg rounded-3xl mx-auto flex items-center justify-center shadow-2xl shadow-primary/40 animate-float">
                    <Gift className="text-white" size={48} />
                  </div>

                  <div className="space-y-2">
                    <h2 className="text-4xl font-display font-bold">Daily <span className="gradient-text">Rewards</span></h2>
                    <p className="text-white/60">Claim your bonus every 24 hours to increase your streak!</p>
                  </div>

                  <div className="flex flex-wrap justify-center gap-2 md:gap-3">
                    {[1, 2, 3, 4, 5, 6, 7].map((day) => (
                      <div 
                        key={day}
                        className={`w-10 h-14 md:w-12 md:h-16 rounded-xl border flex flex-col items-center justify-center gap-1 transition-all ${
                          (user?.streak || 0) >= day 
                            ? 'bg-primary/20 border-primary text-primary' 
                            : 'bg-white/5 border-white/10 text-white/20'
                        }`}
                      >
                        <span className="text-[8px] md:text-[10px] font-bold uppercase">D{day}</span>
                        {day === 7 ? <Sparkles className="w-3.5 h-3.5 md:w-4 md:h-4" /> : <Flame className="w-3.5 h-3.5 md:w-4 md:h-4" />}
                        <span className="text-[10px] md:text-xs font-bold">{day * 10}</span>
                      </div>
                    ))}
                  </div>

                  <button 
                    onClick={handleDailyClaim}
                    className="w-full py-5 rounded-2xl gradient-bg font-bold text-xl shadow-xl shadow-primary/20 hover:scale-[1.02] active:scale-[0.98] transition-all"
                  >
                    Claim Daily Bonus
                  </button>
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === 'coupons' && (
            <motion.div 
              key="coupons"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="max-w-xl mx-auto space-y-8"
            >
              <div className="glass p-6 md:p-10 rounded-3xl md:rounded-[2.5rem] border border-white/10 text-center space-y-8">
                <div className="w-20 h-20 bg-secondary/20 rounded-3xl mx-auto flex items-center justify-center text-secondary">
                  <Ticket size={40} />
                </div>

                <div className="space-y-2">
                  <h2 className="text-3xl font-display font-bold">Redeem <span className="gradient-text">Coupon</span></h2>
                  <p className="text-white/60">Enter a valid code to receive instant TLX coins.</p>
                </div>

                <form onSubmit={handleCouponRedeem} className="space-y-4">
                  <input 
                    type="text" 
                    value={couponCode}
                    onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                    placeholder="ENTER CODE HERE"
                    className="w-full bg-white/5 border border-white/10 rounded-2xl px-6 py-4 text-center text-2xl font-display font-bold tracking-widest focus:outline-none focus:border-secondary transition-colors"
                  />
                  <button type="submit" className="w-full py-4 rounded-2xl bg-secondary hover:bg-secondary/80 font-bold text-lg transition-all">
                    Redeem Now
                  </button>
                </form>
              </div>
            </motion.div>
          )}

          {activeTab === 'profile' && user && (
            <motion.div 
              key="profile"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
            >
              <Profile user={user} />
            </motion.div>
          )}

          {activeTab === 'withdraw' && settings.withdrawals_enabled === 'true' && (
            <motion.div 
              key="withdraw"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="max-w-2xl mx-auto space-y-8"
            >
              <div className="glass p-10 rounded-[2.5rem] border border-white/10 space-y-8">
                <div className="flex flex-col md:flex-row items-center justify-between gap-6">
                  <div className="flex flex-col md:flex-row items-center gap-4 text-center md:text-left">
                    <div className="p-4 bg-accent/20 rounded-2xl text-accent"><Wallet size={32} /></div>
                    <div>
                      <h2 className="text-2xl md:text-3xl font-display font-bold">Withdraw <span className="gradient-text">Funds</span></h2>
                      <p className="text-white/60 text-sm">Convert your TLX to real rewards.</p>
                    </div>
                  </div>
                  <div className="text-center md:text-right">
                    <p className="text-white/40 text-xs font-bold uppercase">Balance</p>
                    <p className="text-xl md:text-2xl font-bold text-accent">{user?.balance.toLocaleString()} TLX</p>
                  </div>
                </div>

                {settings.withdrawals_enabled === 'true' ? (
                  <form onSubmit={handleWithdrawal} className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="space-y-2">
                        <label className="text-xs font-bold text-white/40 uppercase ml-1">Amount</label>
                        <input 
                          name="amount"
                          type="number" 
                          min={settings.min_withdrawal}
                          max={user?.balance}
                          placeholder={`Min: ${settings.min_withdrawal}`}
                          className="w-full bg-white/5 border border-white/10 rounded-2xl px-5 py-4 focus:outline-none focus:border-accent transition-colors"
                          required
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="text-xs font-bold text-white/40 uppercase ml-1">Method</label>
                        <select 
                          name="method"
                          className="w-full bg-white/5 border border-white/10 rounded-2xl px-5 py-4 focus:outline-none focus:border-accent transition-colors appearance-none"
                          required
                        >
                          <option value="paypal">PayPal</option>
                          <option value="bitcoin">Bitcoin (BTC)</option>
                          <option value="ethereum">Ethereum (ETH)</option>
                          <option value="giftcard">Amazon Gift Card</option>
                        </select>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-white/40 uppercase ml-1">Destination Address / Email</label>
                      <input 
                        name="address"
                        type="text" 
                        placeholder="Enter your wallet address or email"
                        className="w-full bg-white/5 border border-white/10 rounded-2xl px-5 py-4 focus:outline-none focus:border-accent transition-colors"
                        required
                      />
                    </div>
                    <button type="submit" className="w-full py-5 rounded-2xl bg-accent hover:bg-accent/80 font-bold text-xl shadow-xl shadow-accent/20 transition-all">
                      Confirm Withdrawal
                    </button>
                  </form>
                ) : (
                  <div className="bg-warning/10 border border-warning/20 p-8 rounded-3xl flex flex-col items-center text-center gap-4">
                    <AlertCircle className="text-warning" size={48} />
                    <div>
                      <h3 className="text-xl font-bold text-warning">Withdrawals Paused</h3>
                      <p className="text-white/60">Withdrawals are temporarily disabled for maintenance. Keep earning, we'll be back soon!</p>
                    </div>
                  </div>
                )}
              </div>
              
              <AdZone placement="withdrawal_section" ads={ads} />
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Notifications */}
      <AnimatePresence>
        {notification && (
          <motion.div
            initial={{ opacity: 0, y: 50, x: '-50%' }}
            animate={{ opacity: 1, y: 0, x: '-50%' }}
            exit={{ opacity: 0, y: 50, x: '-50%' }}
            className={`fixed bottom-24 md:bottom-8 left-1/2 z-[300] px-6 py-3 rounded-2xl shadow-2xl flex items-center gap-3 border ${
              notification.type === 'success' ? 'bg-accent/90 border-accent/20' : 'bg-red-500/90 border-red-500/20'
            } backdrop-blur-md text-white font-bold`}
          >
            {notification.type === 'success' ? <CheckCircle2 size={20} /> : <AlertCircle size={20} />}
            {notification.message}
          </motion.div>
        )}
      </AnimatePresence>

      <AdminButton show={showAdminButton} onLogin={(token) => setAdminToken(token)} />
      
      {adminToken && (
        <AdminDashboard onLogout={() => setAdminToken(null)} />
      )}

      <footer className="max-w-7xl mx-auto px-4 py-8 md:py-12 border-t border-white/5 text-center space-y-4">
        <p className="text-white/20 text-sm font-medium">
          &copy; 2026 TeleX (TLX) Earning Platform. All rights reserved.
        </p>
        <AdZone placement="global_footer" ads={ads} />
      </footer>
    </div>
  );
}
