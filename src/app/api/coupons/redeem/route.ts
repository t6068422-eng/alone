import { NextResponse } from 'next/server';
import { db } from '@/lib/firebase';
import { collection, query, where, getDocs, doc, getDoc, updateDoc, increment, arrayUnion } from 'firebase/firestore';

export async function POST(req: Request) {
  try {
    const { userId, code } = await req.json();
    if (!userId || !code) return NextResponse.json({ error: 'Missing parameters' }, { status: 400 });

    // Find coupon
    const couponsRef = collection(db, 'coupons');
    const q = query(couponsRef, where('code', '==', code.toUpperCase()), where('is_active', '==', true));
    const querySnap = await getDocs(q);

    if (querySnap.empty) return NextResponse.json({ error: 'Invalid or inactive coupon' }, { status: 404 });

    const couponDoc = querySnap.docs[0];
    const couponData = couponDoc.data();

    if (couponData.used_count >= couponData.usage_limit) {
      return NextResponse.json({ error: 'Coupon usage limit reached' }, { status: 400 });
    }

    // Check if user already used it (optional, but good)
    const userRef = doc(db, 'users', userId);
    const userSnap = await getDoc(userRef);
    if (!userSnap.exists()) return NextResponse.json({ error: 'User not found' }, { status: 404 });
    
    const userData = userSnap.data();
    if (userData.used_coupons && userData.used_coupons.includes(code.toUpperCase())) {
      return NextResponse.json({ error: 'You have already used this coupon' }, { status: 400 });
    }

    // Redeem
    await updateDoc(couponDoc.ref, { used_count: increment(1) });
    await updateDoc(userRef, {
      balance: increment(couponData.reward),
      total_earned: increment(couponData.reward),
      used_coupons: arrayUnion(code.toUpperCase())
    });

    return NextResponse.json({ success: true, reward: couponData.reward });
  } catch (error) {
    console.error('Coupon redeem error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
