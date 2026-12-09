'use client'
import { usePathname } from 'next/navigation'

// Wraps page children with a key tied to pathname.
// When the route changes, React unmounts and remounts this subtree,
// guaranteeing the .fade CSS animation fires on every navigation.
export default function PageTransition({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  return <div key={pathname} style={{ display: 'contents' }}>{children}</div>
}
