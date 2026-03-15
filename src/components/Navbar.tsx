'use client';

import React from 'react';
import { Coins, Home, ClipboardList, Gamepad2, Gift, Ticket, Wallet, Users } from 'lucide-react';

interface NavbarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  balance: number;
  settings?: any;
  onAdminTrigger: () => void;
}

const Navbar: React.FC<NavbarProps> = ({ activeTab, setActiveTab, balance, settings, onAdminTrigger }) => {
  const [logoClicks, setLogoClicks] = React.useState(0);

  const handleLogoClick = () => {
    const newCount = logoClicks + 1;
    setLogoClicks(newCount);
    if (newCount >= 5) {
      onAdminTrigger();
      setLogoClicks(0);
    }
    setActiveTab('home');
  };

  const navItems = [
    { id: 'home', icon: Home, label: 'Home' },
    { id: 'tasks', icon: ClipboardList, label: 'Tasks' },
    { id: 'games', icon: Gamepad2, label: 'Games' },
    { id: 'daily', icon: Gift, label: 'Daily' },
    { id: 'coupons', icon: Ticket, label: 'Coupons' },
    { id: 'profile', icon: Users, label: 'Profile' },
    ...(settings?.withdrawals_enabled === 'true' ? [{ id: 'withdraw', icon: Wallet, label: 'Withdraw' }] : []),
  ];

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 glass border-b border-white/10 px-4 py-3">
      <div className="max-w-7xl mx-auto flex items-center justify-between">
        <div className="flex items-center gap-2 cursor-pointer select-none" onClick={handleLogoClick}>
          <div className="w-10 h-10 gradient-bg rounded-xl flex items-center justify-center shadow-lg shadow-primary/20">
            <Gamepad2 className="text-white" size={24} />
          </div>
          <span className="hidden sm:inline text-xl font-display font-bold tracking-tight">
            TeleX <span className="gradient-text">(TLX)</span>
          </span>
        </div>

        <div className="hidden md:flex items-center gap-6">
          {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`flex items-center gap-2 px-3 py-2 rounded-lg transition-all ${
                activeTab === item.id
                  ? 'bg-white/10 text-white'
                  : 'text-white/60 hover:text-white hover:bg-white/5'
              }`}
            >
              <item.icon size={18} />
              <span className="text-sm font-medium">{item.label}</span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 md:gap-3 bg-white/5 px-3 md:px-4 py-1.5 md:py-2 rounded-full border border-white/10">
          <Coins className="text-warning" size={18} />
          <span className="font-bold text-sm md:text-lg">{balance.toLocaleString()}</span>
          <span className="text-[10px] md:text-xs font-bold text-white/40">TLX</span>
        </div>
      </div>

      {/* Mobile Nav */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 glass border-t border-white/10 flex justify-around py-3 px-2">
        {navItems.map((item) => (
          <button
            key={item.id}
            onClick={() => setActiveTab(item.id)}
            className={`flex flex-col items-center gap-1 transition-all ${
              activeTab === item.id ? 'text-primary' : 'text-white/40'
            }`}
          >
            <item.icon size={20} />
            <span className="text-[10px] font-bold uppercase tracking-wider">{item.label}</span>
          </button>
        ))}
      </div>
    </nav>
  );
};

export default Navbar;
