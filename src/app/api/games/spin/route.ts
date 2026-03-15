import { NextResponse } from 'next/server';
import { db } from '@/lib/firebase';
import { doc, getDoc, updateDoc, increment, collection, addDoc, serverTimestamp } from 'firebase/firestore';

export async function POST(req: Request) {
  try {
    const { userId } = await req.json();
    if (!userId) return NextResponse.json({ error: 'User ID required' }, { status: 400 });

    const userRef = doc(db, 'users', userId);
    const userSnap = await getDoc(userRef);

    if (!userSnap.exists()) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const userData = userSnap.data();
    if (userData.balance < 10) {
      return NextResponse.json({ error: 'Insufficient balance' }, { status: 400 });
    }

    // Spin logic
    const segments = [
      { label: '0', reward: 0 },
      { label: '10', reward: 10 },
      { label: '50', reward: 50 },
      { label: '0', reward: 0 },
      { label: '100', reward: 100 },
      { label: '10', reward: 10 },
      { label: '25', reward: 25 },
      { label: '0', reward: 0 },
    ];

    const winningIndex = Math.floor(Math.random() * segments.length);
    const reward = segments[winningIndex].reward;

    // Update user balance
    await updateDoc(userRef, {
      balance: increment(reward - 10),
      total_earned: increment(reward),
      [`game_stats.SpinWheel.plays`]: increment(1),
      [`game_stats.SpinWheel.wins`]: increment(reward > 0 ? 1 : 0),
      [`game_stats.SpinWheel.total_won`]: increment(reward)
    });

    return NextResponse.json({ success: true, winningIndex, reward });
  } catch (error) {
    console.error('Spin API error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
