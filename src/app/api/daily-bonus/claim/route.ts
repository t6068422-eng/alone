import { NextResponse } from 'next/server';
import { db } from '@/lib/firebase';
import { doc, getDoc, updateDoc, increment, serverTimestamp } from 'firebase/firestore';

export async function POST(req: Request) {
  try {
    const { userId } = await req.json();
    if (!userId) return NextResponse.json({ error: 'User ID required' }, { status: 400 });

    const userRef = doc(db, 'users', userId);
    const userSnap = await getDoc(userRef);

    if (!userSnap.exists()) return NextResponse.json({ error: 'User not found' }, { status: 404 });
    const userData = userSnap.data();

    const now = new Date();
    const lastClaim = userData.last_daily_claim ? new Date(userData.last_daily_claim) : null;

    if (lastClaim && (now.getTime() - lastClaim.getTime()) < 24 * 60 * 60 * 1000) {
      return NextResponse.json({ error: 'Bonus already claimed today' }, { status: 400 });
    }

    // Calculate streak
    let newStreak = 1;
    if (lastClaim && (now.getTime() - lastClaim.getTime()) < 48 * 60 * 60 * 1000) {
      newStreak = (userData.streak || 0) + 1;
      if (newStreak > 7) newStreak = 1;
    }

    const reward = newStreak * 10;

    await updateDoc(userRef, {
      balance: increment(reward),
      total_earned: increment(reward),
      streak: newStreak,
      last_daily_claim: now.toISOString()
    });

    return NextResponse.json({ success: true, reward, streak: newStreak });
  } catch (error) {
    console.error('Daily claim error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
