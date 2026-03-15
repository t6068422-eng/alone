import { NextResponse } from 'next/server';
import { db } from '@/lib/firebase';
import { doc, getDoc, updateDoc, increment } from 'firebase/firestore';

export async function POST(req: Request) {
  try {
    const { sessionId } = await req.json();
    if (!sessionId) return NextResponse.json({ error: 'Missing parameters' }, { status: 400 });

    const sessionRef = doc(db, 'mines_sessions', sessionId);
    const sessionSnap = await getDoc(sessionRef);

    if (!sessionSnap.exists()) return NextResponse.json({ error: 'Session not found' }, { status: 404 });
    const sessionData = sessionSnap.data();

    if (sessionData.isGameOver || sessionData.isCashedOut) {
      return NextResponse.json({ error: 'Game already over' }, { status: 400 });
    }

    if (sessionData.revealed.length === 0) {
      return NextResponse.json({ error: 'No tiles revealed' }, { status: 400 });
    }

    const winAmount = Math.floor(sessionData.bet * sessionData.multiplier);

    // Update session
    await updateDoc(sessionRef, { isCashedOut: true });

    // Update user
    const userRef = doc(db, 'users', sessionData.userId);
    await updateDoc(userRef, {
      balance: increment(winAmount),
      total_earned: increment(winAmount),
      [`game_stats.Mines.plays`]: increment(1),
      [`game_stats.Mines.wins`]: increment(1),
      [`game_stats.Mines.total_won`]: increment(winAmount)
    });

    return NextResponse.json({ success: true, winAmount, board: sessionData.board });
  } catch (error) {
    console.error('Mines cashout error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
