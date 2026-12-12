'use client';

/* The secret arcade game: Lost Packet, the 404 page's runner, unlocked by getting a packet 200
   hops home there. Same game, its own page, endless runs once you've won. */

import Link from 'next/link';
import { LostPacket } from '@/components/rooms/LostPacket';
import s from './LostPacketGame.module.css';

export function LostPacketGame() {
  return (
    <div className={s.room}>
      <header className={s.top}>
        <Link href="/arcade" className={s.back}>
          ← Arcade
        </Link>
        <h1 className={s.title}>
          Lost Packet <span>★ secret</span>
        </h1>
      </header>
      <p className={s.lede}>You found it on a page that doesn&rsquo;t exist. Get the request 200 hops home, then see how far past it you can go.</p>
      <LostPacket path="/arcade/lost-packet" secret />
    </div>
  );
}
