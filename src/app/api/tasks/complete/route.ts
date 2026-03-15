import { NextResponse } from 'next/server';
import { db } from '@/lib/firebase';
import { doc, getDoc, updateDoc, increment, arrayUnion } from 'firebase/firestore';

export async function POST(req: Request) {
  try {
    const { userId, taskId } = await req.json();
    if (!userId || !taskId) return NextResponse.json({ error: 'Missing parameters' }, { status: 400 });

    const taskRef = doc(db, 'tasks', taskId);
    const taskSnap = await getDoc(taskRef);
    if (!taskSnap.exists()) return NextResponse.json({ error: 'Task not found' }, { status: 404 });
    const taskData = taskSnap.data();

    const userRef = doc(db, 'users', userId);
    const userSnap = await getDoc(userRef);
    if (!userSnap.exists()) return NextResponse.json({ error: 'User not found' }, { status: 404 });
    const userData = userSnap.data();

    if (userData.completed_tasks && userData.completed_tasks.includes(taskId)) {
      return NextResponse.json({ error: 'Task already completed' }, { status: 400 });
    }

    // Complete task
    await updateDoc(userRef, {
      balance: increment(taskData.reward),
      total_earned: increment(taskData.reward),
      completed_tasks: arrayUnion(taskId),
      completed_tasks_count: increment(1)
    });

    return NextResponse.json({ success: true, reward: taskData.reward });
  } catch (error) {
    console.error('Task complete error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
