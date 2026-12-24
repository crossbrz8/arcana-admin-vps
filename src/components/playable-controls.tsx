"use client";
import {useEffect,useRef} from "react";
import {X} from "lucide-react";
import {Badge} from "@/components/ui/badge";
import {Button} from "@/components/ui/button";
import {PlayerDetail} from "./control-forms";
import type {Role} from "@/lib/roles";
import type {Player} from "@/lib/admin-data";
export type PlayableCapabilities={environment:"playable-test"|"production";role:Role;readOnly?:boolean;catalog:string[];sealCatalog?:{id:string;slot:string;unique:boolean}[];runeCatalog?:string[];capabilities:{grantItem:boolean;adjustRunar:boolean;permanentBan:boolean;adjustArcana?:boolean;manageRunes?:boolean;manageSeals?:boolean;manageReports?:boolean}};
export function PlayablePlayerDialog({player,config,onClose,onChange}:{player:Player;config:PlayableCapabilities;onClose:()=>void;onChange:()=>void}){
 const dialog=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const element=dialog.current;if(!element)return;if(!element.open)element.showModal();},[]);
 return <dialog ref={dialog} aria-labelledby="stage-player-title" onCancel={e=>{e.preventDefault();dialog.current?.close();}} onClose={onClose} className="player-drawer live-drawer stage-player-dialog" onClick={e=>{if(e.target===e.currentTarget)dialog.current?.close();}}>
  <div className="drawer-top"><Badge variant="outline">{config.environment==="production"?"OFICIAL · DADOS REAIS":"APENAS TESTE JOGÁVEL"}</Badge><Button variant="ghost" size="icon" aria-label={config.environment==="production"?"Fechar jogador do oficial":"Fechar jogador do teste"} autoFocus onClick={()=>dialog.current?.close()}><X size={20}/></Button></div>
  <span className="player-avatar large" aria-hidden="true">{(player.name??"?").slice(0,2).toUpperCase()}</span>
  <h2 id="stage-player-title">{player.name||"Sem personagem"}</h2><p>Conta {player.accountKey}</p>
  <PlayerDetail key={player.id} role={config.role} features={config.capabilities} player={player} catalog={config.catalog} onChange={onChange} playable playableConfig={config}/>
 </dialog>;
}
