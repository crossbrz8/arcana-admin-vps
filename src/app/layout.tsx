import type { Metadata } from "next";
import "./globals.css";
import "./admin-theme.css";
import "./live-control.css";
import "./studio.css";
import "./playable-player.css";
import "./invites.css";
export const metadata: Metadata={ title:"Arcana Control | Administração", description:"Painel privado de administração do Project Arcana.",robots:{index:false,follow:false} };
export default function RootLayout({children}:Readonly<{children:React.ReactNode}>){return <html lang="pt-BR" className="dark"><body>{children}</body></html>;}