import { NextResponse } from 'next/server';
import { db } from '@/lib/firebase';
import { doc, getDoc, updateDoc } from 'firebase/firestore';

const calculateMultiplier = (mines: number, revealed: number) => {
  const total = 25;
  let mult = 1;
  for (let i = 0; i < revealed; i++) {
    mult *= (total - i) / (total - mines - i);
  }
  return mult * 0.98; // 2% house edge
};

export async function POST(req: Request) {
  try {
    const { sessionId, index } = await req.json();
    if (!sessionId || index === undefined) return NextResponse.json({ error: 'Missing parameters' }, { status: 400 });

    const sessionRef = doc(db, 'mines_sessions', sessionId);
    const sessionSnap = await getDoc(sessionRef);

    if (!sessionSnap.exists()) return NextResponse.json({ error: 'Session not found' }, { status: 404 });
    const sessionData = sessionSnap.data();

    if (sessionData.isGameOver || sessionData.isCashedOut) {
      return NextResponse.json({ error: 'Game already over' }, { status: 400 });
    }

    if (sessionData.revealed.includes(index)) {
      return NextResponse.json({ error: 'Already revealed' }, { status: 400 });
    }

    const isMine = sessionData.board[index];
    const newRevealed = [...sessionData.revealed, index];

    if (isMine) {
      await updateDoc(sessionRef, { isGameOver: true, revealed: newRevealed });
      return NextResponse.json({ success: true, isGameOver: true, board: sessionData.board });
    } else {
      const newMultiplier = calculateMultiplier(sessionData.minesCount, newRevealed.length);
      await updateDoc(sessionRef, { revealed: newRevealed, multiplier: newMultiplier });
      return NextResponse.json({ success: true, isGameOver: false, revealed: newRevealed, multiplier: newMultiplier });
    }
  } catch (error) {
    console.error('Mines reveal error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
