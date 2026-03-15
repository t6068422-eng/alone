import { NextResponse } from 'next/server';
import { db } from '@/lib/firebase';
import { doc, getDoc, updateDoc, increment, collection, addDoc, serverTimestamp } from 'firebase/firestore';

export async function POST(req: Request) {
  try {
    const { userId, amount, method, address } = await req.json();
    if (!userId || !amount || !method || !address) return NextResponse.json({ error: 'Missing parameters' }, { status: 400 });

    // Check settings
    const settingsRef = doc(db, 'settings', 'withdrawals_enabled');
    const settingsSnap = await getDoc(settingsRef);
    if (settingsSnap.exists() && settingsSnap.data().value === 'false') {
      return NextResponse.json({ error: 'Withdrawals are currently disabled' }, { status: 400 });
    }

    const minWithdrawRef = doc(db, 'settings', 'min_withdrawal');
    const minWithdrawSnap = await getDoc(minWithdrawRef);
    const minAmount = minWithdrawSnap.exists() ? parseInt(minWithdrawSnap.data().value) : 1000;

    if (amount < minAmount) {
      return NextResponse.json({ error: `Minimum withdrawal is ${minAmount} TLX` }, { status: 400 });
    }

    const userRef = doc(db, 'users', userId);
    const userSnap = await getDoc(userRef);

    if (!userSnap.exists()) return NextResponse.json({ error: 'User not found' }, { status: 404 });
    const userData = userSnap.data();

    if (userData.balance < amount) {
      return NextResponse.json({ error: 'Insufficient balance' }, { status: 400 });
    }

    // Create withdrawal request
    await addDoc(collection(db, 'withdrawals'), {
      user_id: userId,
      username: userData.username,
      amount,
      method,
      address,
      status: 'pending',
      created_at: serverTimestamp()
    });

    // Deduct balance
    await updateDoc(userRef, { balance: increment(-amount) });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Withdraw error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
