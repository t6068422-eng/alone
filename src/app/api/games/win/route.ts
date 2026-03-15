import { NextResponse } from 'next/server';
import { db } from '@/lib/firebase';
import { doc, getDoc, updateDoc, increment } from 'firebase/firestore';

export async function POST(req: Request) {
  try {
    const { userId, game, reward } = await req.json();
    if (!userId || !game || reward === undefined) return NextResponse.json({ error: 'Missing parameters' }, { status: 400 });

    const userRef = doc(db, 'users', userId);
    
    await updateDoc(userRef, {
      balance: increment(reward),
      total_earned: increment(reward),
      [`game_stats.${game}.plays`]: increment(1),
      [`game_stats.${game}.wins`]: increment(reward > 0 ? 1 : 0),
      [`game_stats.${game}.total_won`]: increment(reward)
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Game win error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
