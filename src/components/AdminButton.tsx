'use client';

import React, { useState } from 'react';
import { Lock, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { db } from '@/lib/firebase';
import { doc, getDoc } from 'firebase/firestore';

interface AdminButtonProps {
  onLogin: (token: string) => void;
  show: boolean;
}

const AdminButton: React.FC<AdminButtonProps> = ({ onLogin, show }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  if (!show) return null;

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const settingsRef = doc(db, 'settings', 'admin_password');
      const settingsSnap = await getDoc(settingsRef);
      const correctPassword = settingsSnap.exists() ? settingsSnap.data().value : 'admin123';

      if (password === correctPassword) {
        onLogin('admin-token');
        setIsOpen(false);
      } else {
        setError('Invalid password');
      }
    } catch (err) {
      setError('Login failed');
    }
  };

  return (
    <>
      <button
        onClick={() => setIsOpen(true)}
        className="fixed bottom-4 right-4 z-[100] flex items-center gap-2 px-4 py-2 rounded-full glass border border-white/20 text-white/60 hover:text-white hover:scale-110 hover:shadow-[0_0_20px_rgba(139,92,246,0.5)] transition-all group"
      >
        <Lock size={16} className="group-hover:text-primary transition-colors" />
        <span className="text-sm font-bold opacity-0 group-hover:opacity-100 transition-opacity">🔒 Admin</span>
      </button>

      <AnimatePresence>
        {isOpen && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="w-full max-w-md glass p-8 rounded-3xl relative overflow-hidden"
            >
              <div className="absolute top-0 left-0 w-full h-1 gradient-bg" />
              <button
                onClick={() => setIsOpen(false)}
                className="absolute top-4 right-4 text-white/40 hover:text-white"
              >
                <X size={24} />
              </button>

              <div className="text-center mb-8">
                <h2 className="text-3xl font-display font-bold mb-2">Admin Access</h2>
                <p className="text-white/60">Enter your credentials to manage TeleX</p>
              </div>

              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-white/60 mb-1">Password</label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:border-primary transition-colors"
                    placeholder="••••••••"
                    required
                  />
                </div>
                {error && <p className="text-red-400 text-sm text-center">{error}</p>}
                <button
                  type="submit"
                  className="w-full gradient-bg py-4 rounded-xl font-bold text-lg shadow-lg shadow-primary/20 hover:scale-[1.02] active:scale-[0.98] transition-all"
                >
                  Unlock Dashboard
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};

export default AdminButton;
