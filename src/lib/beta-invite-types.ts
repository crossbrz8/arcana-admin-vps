export type MailStatus={state:"not-requested"|"pending"|"uncertain"|"rejected"|"provider-accepted"|"unavailable";acceptedAt?:string};
export type InviteStatus="pending"|"accepted"|"expired"|"revoked";
export type BetaInvite={id:string;email:string;status:InviteStatus;createdAt:string;expiresAt:string;acceptedAt:string|null;revokedAt:string|null;mail?:MailStatus};
export type InviteDraft={subject:string;html:string;text:string;eml:string};
export type PreparedInvite={invite:BetaInvite;draft:InviteDraft;sendLink?:string};