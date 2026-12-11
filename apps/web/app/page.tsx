import { redirect } from 'next/navigation';
import { getSession } from '@/lib/server/auth';
import { homeFor } from '@/lib/server/session-actor';
export default async function Home() {
  const s = await getSession();
  redirect(s ? homeFor(s.role) : '/login');
}
