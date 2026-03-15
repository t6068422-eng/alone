export interface User {
  id: string;
  username: string;
  balance: number;
  total_earned: number;
  streak: number;
  last_daily_claim: string | null;
  is_blocked: boolean;
  block_reason: string | null;
  completed_tasks_count: number;
  game_stats: {
    [gameKey: string]: {
      plays: number;
      wins: number;
      total_won: number;
    };
  };
  badges: string[];
  role: 'user' | 'admin';
}

export interface Task {
  id: string;
  title: string;
  reward: number;
  time_estimate: string;
  category: string;
  icon: string;
  link?: string;
  wait_time?: number;
  expires_at?: string;
}

export interface Coupon {
  id: string;
  code: string;
  reward: number;
  usage_limit: number;
  used_count: number;
  expiry_date: string | null;
  is_active: boolean;
}

export interface Ad {
  id: string;
  placement: string;
  code: string;
  device_targeting: string;
}

export interface Withdrawal {
  id: string;
  user_id: string;
  username?: string;
  amount: number;
  method: string;
  address: string;
  status: string;
  created_at: string;
}

export interface Stats {
  totalUsers: number;
  totalCoins: number;
  activeTasks: number;
}
