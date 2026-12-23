export type InviteStatus="pending"|"accepted"|"expired"|"revoked";
export type BetaInvite={id:string;email:string;status:InviteStatus;createdAt:string;expiresAt:string;acceptedAt:string|null;revokedAt:string|null};
export type InviteDraft={subject:string;html:string;text:string;eml:string};
export type PreparedInvite={invite:BetaInvite;draft:InviteDraft};