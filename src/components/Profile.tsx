'use client';

import React from 'react';
import { motion } from 'motion/react';
import { 
  Trophy, Target, Gamepad2, Coins, Star, 
  Award, Zap, Flame, CheckCircle2, TrendingUp 
} from 'lucide-react';
import { User } from '../types';

interface ProfileProps {
  user: User;
}

const BADGE_DETAILS: { [key: string]: { label: string; icon: any; color: string; description: string } } = {
  first_task: { 
    label: 'Early Bird', 
    icon: Zap, 
    color: 'text-yellow-400', 
    description: 'Completed your first task!' 
  },
  task_master: { 
    label: 'Task Master', 
    icon: Target, 
    color: 'text-blue-400', 
    description: 'Completed 10 tasks.' 
  },
  legendary_earner: { 
    label: 'Legendary', 
    icon: Trophy, 
    color: 'text-purple-400', 
    description: 'Completed 50 tasks.' 
  },
  gamer: { 
    label: 'Gamer', 
    icon: Gamepad2, 
    color: 'text-green-400', 
    description: 'Played 10 games.' 
  },
  pro_gamer: { 
    label: 'Pro Gamer', 
    icon: Award, 
    color: 'text-red-400', 
    description: 'Played 100 games.' 
  },
};

const Profile: React.FC<ProfileProps> = ({ user }) => {
  const gameStatsArray = Object.entries(user.game_stats || {});
  const totalGamePlays = gameStatsArray.reduce((acc, [_, stats]) => acc + (stats as any).plays, 0);
  const totalGameWins = gameStatsArray.reduce((acc, [_, stats]) => acc + (stats as any).wins, 0);

  return (
    <div className="space-y-8 pb-12">
      {/* Header Profile Card */}
      <div className="glass p-8 rounded-[2.5rem] border border-white/10 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-primary/10 rounded-full -mr-32 -mt-32 blur-3xl" />
        
        <div className="flex flex-col md:flex-row items-center gap-8 relative z-10">
          <div className="w-32 h-32 rounded-3xl bg-gradient-to-br from-primary to-accent flex items-center justify-center text-white shadow-2xl shadow-primary/20">
            <span className="text-5xl font-display font-bold">{user.username.charAt(0).toUpperCase()}</span>
          </div>
          
          <div className="text-center md:text-left space-y-2">
            <h1 className="text-4xl font-display font-bold">{user.username}</h1>
            <div className="flex flex-wrap justify-center md:justify-start gap-3">
              <div className="px-3 py-1 bg-white/5 border border-white/10 rounded-full text-xs font-bold text-white/60 flex items-center gap-1">
                <Flame size={14} className="text-orange-500" />
                {user.streak} Day Streak
              </div>
              <div className="px-3 py-1 bg-white/5 border border-white/10 rounded-full text-xs font-bold text-white/60 flex items-center gap-1">
                <CheckCircle2 size={14} className="text-accent" />
                Verified User
              </div>
            </div>
          </div>
          
          <div className="md:ml-auto grid grid-cols-2 gap-4 w-full md:w-auto">
            <div className="glass p-4 rounded-2xl border border-white/5 text-center">
              <p className="text-[10px] font-bold text-white/40 uppercase">Balance</p>
              <p className="text-xl font-bold text-accent">{user.balance.toLocaleString()}</p>
            </div>
            <div className="glass p-4 rounded-2xl border border-white/5 text-center">
              <p className="text-[10px] font-bold text-white/40 uppercase">Total Earned</p>
              <p className="text-xl font-bold text-primary">{user.total_earned.toLocaleString()}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Column: Stats */}
        <div className="lg:col-span-2 space-y-8">
          {/* Main Stats Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="glass p-6 rounded-3xl border border-white/10 flex items-center gap-4">
              <div className="p-4 bg-primary/20 rounded-2xl text-primary"><Star size={24} /></div>
              <div>
                <p className="text-white/40 text-xs font-bold uppercase">Tasks Completed</p>
                <p className="text-2xl font-bold">{user.completed_tasks_count}</p>
              </div>
            </div>
            <div className="glass p-6 rounded-3xl border border-white/10 flex items-center gap-4">
              <div className="p-4 bg-secondary/20 rounded-2xl text-secondary"><Gamepad2 size={24} /></div>
              <div>
                <p className="text-white/40 text-xs font-bold uppercase">Games Played</p>
                <p className="text-2xl font-bold">{totalGamePlays}</p>
              </div>
            </div>
          </div>

          {/* Game Statistics Table */}
          <div className="glass rounded-[2rem] border border-white/10 overflow-hidden">
            <div className="p-6 border-b border-white/10 flex items-center justify-between">
              <h3 className="text-xl font-display font-bold flex items-center gap-2">
                <TrendingUp size={20} className="text-accent" />
                Game Statistics
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-white/5 text-[10px] font-bold text-white/40 uppercase tracking-wider">
                  <tr>
                    <th className="px-6 py-4">Game</th>
                    <th className="px-6 py-4">Plays</th>
                    <th className="px-6 py-4">Wins</th>
                    <th className="px-6 py-4">Total Won</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {gameStatsArray.length > 0 ? gameStatsArray.map(([game, stats]: [string, any]) => (
                    <tr key={game} className="hover:bg-white/5 transition-colors">
                      <td className="px-6 py-4 font-bold capitalize">{game.replace(/_/g, ' ')}</td>
                      <td className="px-6 py-4">{stats.plays}</td>
                      <td className="px-6 py-4 text-accent">{stats.wins}</td>
                      <td className="px-6 py-4 font-bold text-primary">{stats.total_won.toLocaleString()} TLX</td>
                    </tr>
                  )) : (
                    <tr>
                      <td colSpan={4} className="px-6 py-12 text-center text-white/20 italic">
                        No games played yet. Start playing to see your stats!
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Right Column: Badges */}
        <div className="space-y-6">
          <div className="glass p-8 rounded-[2rem] border border-white/10 h-full">
            <h3 className="text-xl font-display font-bold mb-6 flex items-center gap-2">
              <Award size={20} className="text-yellow-400" />
              Achievements
            </h3>
            
            <div className="space-y-4">
              {Object.entries(BADGE_DETAILS).map(([id, details]) => {
                const isEarned = user.badges.includes(id);
                return (
                  <div 
                    key={id}
                    className={`p-4 rounded-2xl border transition-all flex items-center gap-4 ${
                      isEarned 
                        ? 'bg-white/5 border-white/10' 
                        : 'bg-black/20 border-white/5 opacity-40 grayscale'
                    }`}
                  >
                    <div className={`p-3 rounded-xl bg-white/5 ${isEarned ? details.color : 'text-white/20'}`}>
                      <details.icon size={24} />
                    </div>
                    <div>
                      <p className={`font-bold text-sm ${isEarned ? 'text-white' : 'text-white/40'}`}>
                        {details.label}
                      </p>
                      <p className="text-[10px] text-white/40">{details.description}</p>
                    </div>
                    {isEarned && (
                      <div className="ml-auto text-accent">
                        <CheckCircle2 size={16} />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Profile;
