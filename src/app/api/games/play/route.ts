import { NextResponse } from 'next/server';
import { db } from '@/lib/firebase';
import { doc, getDoc, updateDoc, increment } from 'firebase/firestore';

export async function POST(req: Request) {
  try {
    const { userId, cost } = await req.json();
    if (!userId || !cost) return NextResponse.json({ error: 'Missing parameters' }, { status: 400 });

    const userRef = doc(db, 'users', userId);
    const userSnap = await getDoc(userRef);

    if (!userSnap.exists()) return NextResponse.json({ error: 'User not found' }, { status: 404 });
    if (userSnap.data().balance < cost) return NextResponse.json({ error: 'Insufficient balance' }, { status: 400 });

    await updateDoc(userRef, { balance: increment(-cost) });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Game play error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
