import { NextResponse } from 'next/server';
import { db } from '@/lib/firebase';
import { doc, getDoc, updateDoc, increment, collection, addDoc, serverTimestamp } from 'firebase/firestore';

export async function POST(req: Request) {
  try {
    const { userId, bet, minesCount } = await req.json();
    if (!userId || !bet || !minesCount) return NextResponse.json({ error: 'Missing parameters' }, { status: 400 });

    const userRef = doc(db, 'users', userId);
    const userSnap = await getDoc(userRef);

    if (!userSnap.exists()) return NextResponse.json({ error: 'User not found' }, { status: 404 });
    if (userSnap.data().balance < bet) return NextResponse.json({ error: 'Insufficient balance' }, { status: 400 });

    // Deduct bet
    await updateDoc(userRef, { balance: increment(-bet) });

    // Generate board
    const board = new Array(25).fill(false);
    let placed = 0;
    while (placed < minesCount) {
      const idx = Math.floor(Math.random() * 25);
      if (!board[idx]) {
        board[idx] = true;
        placed++;
      }
    }

    // Create session
    const sessionRef = await addDoc(collection(db, 'mines_sessions'), {
      userId,
      bet,
      minesCount,
      board,
      revealed: [],
      isGameOver: false,
      isCashedOut: false,
      multiplier: 1,
      created_at: serverTimestamp()
    });

    return NextResponse.json({ success: true, sessionId: sessionRef.id });
  } catch (error) {
    console.error('Mines start error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
