'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
export function Footer(){const pathname=usePathname();if(pathname.startsWith('/documentation'))return null;return <footer className="site-footer"><div className="container footer-top"><span>Copyright © 2026, <em>Hoàng Duy.</em> All Rights Reserved</span><nav aria-label="Footer navigation">{['About','Case Studies','Projects','Resume','FAQ'].map(name=><Link key={name} href={'/#'+name.toLowerCase().replace(' ','-')}>{name}</Link>)}</nav></div></footer>}
