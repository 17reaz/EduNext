import { supabase } from "@/lib/supabase/client";
export interface StaffMember {id:string;employee_code:string;full_name:string;designation:string|null;phone:string|null;joining_date:string|null;status:string|null}
export interface SchoolRole {role_id:string;role_name:string;description:string|null;is_system:boolean}
export interface SchoolInvitation {id:string;email:string;full_name:string;employee_code:string;role_name:string;status:"pending"|"accepted"|"expired"|"revoked";expires_at:string;created_at:string}
export interface SchoolAccessMember {membership_id:string;employee_code:string|null;full_name:string;email:string|null;designation:string|null;membership_status:string;role_ids:string[];role_names:string[]}
export async function listSchoolAccessMembers(schoolId:string):Promise<SchoolAccessMember[]>{
 // eslint-disable-next-line @typescript-eslint/no-explicit-any -- RPC was added in the ACL migration; generated types are refreshed separately.
 const db=supabase as any;const {data,error}=await db.rpc("get_school_access_members",{p_school_id:schoolId});if(error)throw error;return(data??[]) as unknown as SchoolAccessMember[]
}
export async function setSchoolMemberRoles(schoolId:string,membershipId:string,roleIds:string[]):Promise<void>{
 // eslint-disable-next-line @typescript-eslint/no-explicit-any -- RPC was added in the ACL migration; generated types are refreshed separately.
 const db=supabase as any;const {error}=await db.rpc("set_school_member_roles",{p_school_id:schoolId,p_membership_id:membershipId,p_role_ids:roleIds});if(error)throw error
}
export async function listSchoolStaff(schoolId:string):Promise<StaffMember[]>{const {data,error}=await supabase.rpc("get_school_staff",{p_school_id:schoolId});if(error)throw error;return(data??[]) as StaffMember[]}
export async function createSchoolStaff(input:{schoolId:string;employeeCode:string;fullName:string;designation?:string;phone?:string;joiningDate?:string}):Promise<string>{const {data,error}=await supabase.rpc("create_school_staff",{p_school_id:input.schoolId,p_employee_code:input.employeeCode.trim(),p_full_name:input.fullName.trim(),p_designation:input.designation?.trim()||undefined,p_phone:input.phone?.trim()||undefined,p_joining_date:input.joiningDate||undefined});if(error)throw error;return data as string}
export async function listSchoolRoles(id:string):Promise<SchoolRole[]>{const {data,error}=await supabase.rpc("get_invitable_school_roles",{p_school_id:id});if(error)throw error;return(data??[]) as SchoolRole[]}
export async function listSchoolInvitations(id:string):Promise<SchoolInvitation[]>{const {data,error}=await supabase.rpc("get_school_invitations",{p_school_id:id});if(error)throw error;return(data??[]) as SchoolInvitation[]}
export async function inviteSchoolStaff(x:{schoolId:string;email:string;fullName:string;employeeCode:string;roleId?:string;roleName?:string}){
 let roleId=x.roleId;
 if(!roleId){const roles=await listSchoolRoles(x.schoolId);roleId=roles.find(r=>r.role_name.toLowerCase()===(x.roleName??"Staff").toLowerCase())?.role_id;}
 if(!roleId)throw new Error("Selected school role is unavailable.");
 const {data,error}=await supabase.functions.invoke("invite-school-member",{body:{action:"invite",school_id:x.schoolId,email:x.email.trim().toLowerCase(),full_name:x.fullName.trim(),employee_code:x.employeeCode.trim(),role_id:roleId}});
 if(error)throw error;if(data?.error)throw new Error(data.error);return data;
}
export async function resendSchoolInvitation(schoolId:string,id:string){const {data,error}=await supabase.functions.invoke("invite-school-member",{body:{action:"resend",school_id:schoolId,invitation_id:id}});if(error)throw error;if(data?.error)throw new Error(data.error)}
export async function revokeSchoolInvitation(id:string){const {error}=await supabase.rpc("revoke_school_invitation",{p_invitation_id:id});if(error)throw error}

export interface ManagedSchoolRole extends SchoolRole {permission_keys:string[]}
export interface SchoolPermission {permission_key:string;description:string|null;permission_group:string}
export async function listManagedSchoolRoles(id:string):Promise<ManagedSchoolRole[]>{const {data,error}=await supabase.rpc("get_school_role_configuration",{p_school_id:id});if(error)throw error;return(data??[]) as ManagedSchoolRole[]}
export async function listSchoolPermissionCatalog(id:string):Promise<SchoolPermission[]>{const {data,error}=await supabase.rpc("get_school_permission_catalog",{p_school_id:id});if(error)throw error;return(data??[]) as SchoolPermission[]}
export async function saveSchoolRole(x:{schoolId:string;roleId?:string|null;name:string;description:string;permissionKeys:string[]}):Promise<string>{const {data,error}=await supabase.rpc("save_school_role",{p_school_id:x.schoolId,p_role_id:x.roleId??null,p_role_name:x.name,p_description:x.description,p_permission_keys:x.permissionKeys});if(error)throw error;return data as string}
export async function deleteSchoolRole(schoolId:string,roleId:string):Promise<void>{const {error}=await supabase.rpc("delete_school_role",{p_school_id:schoolId,p_role_id:roleId});if(error)throw error}
