import type { BoardDocument } from "@/lib/board-document";
import { validateBoardDocument } from "@/lib/board-document";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export interface CloudBoard {
  id: string;
  workspaceId: string;
  title: string;
  document: BoardDocument;
  revision: number;
  updatedAt: number;
}

export async function getSignedInUserId(): Promise<string | null> {
  const { data, error } = await createSupabaseBrowserClient().auth.getUser();
  if (error) return null;
  return data.user?.id ?? null;
}

export async function listCloudBoards(): Promise<CloudBoard[]> {
  const supabase = createSupabaseBrowserClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) return [];
  const { data, error } = await supabase.from("boards")
    .select("id, workspace_id, title, snapshot, revision, updated_at")
    .is("deleted_at", null)
    .order("updated_at", { ascending: false });
  if (error) throw new Error("Cloud boards could not be loaded. Check your connection and access.");
  return (data ?? []).map((row) => ({
    id: row.id as string,
    workspaceId: row.workspace_id as string,
    title: row.title as string,
    document: validateBoardDocument(row.snapshot),
    revision: Number(row.revision),
    updatedAt: Date.parse(String(row.updated_at)),
  }));
}

export async function loadCloudBoard(id: string): Promise<CloudBoard | null> {
  const supabase = createSupabaseBrowserClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) return null;
  const { data, error } = await supabase.from("boards")
    .select("id, workspace_id, title, snapshot, revision, updated_at")
    .eq("id", id)
    .is("deleted_at", null)
    .maybeSingle();
  if (error) throw new Error("This cloud board could not be loaded.");
  if (!data) return null;
  return {
    id: data.id as string,
    workspaceId: data.workspace_id as string,
    title: data.title as string,
    document: validateBoardDocument(data.snapshot),
    revision: Number(data.revision),
    updatedAt: Date.parse(String(data.updated_at)),
  };
}

export async function importLocalBoardToCloud(localId: string, document: BoardDocument): Promise<string> {
  const supabase = createSupabaseBrowserClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) throw new Error("Sign in to import boards to your workspace.");
  const { data: workspace, error: workspaceError } = await supabase.from("workspaces")
    .select("id")
    .eq("owner_id", authData.user.id)
    .eq("is_personal", true)
    .maybeSingle();
  if (workspaceError || !workspace) throw new Error("Your personal cloud workspace is not ready yet.");
  const { data, error } = await supabase.rpc("create_board_with_snapshot", {
    p_workspace_id: workspace.id,
    p_document: validateBoardDocument(document),
    p_description: "Imported from this device",
    p_source_local_id: localId,
  });
  if (error || typeof data !== "string") throw new Error("This board could not be added to your cloud workspace.");
  return data;
}

export async function saveCloudSnapshot(id: string, expectedRevision: number, document: BoardDocument): Promise<number> {
  const { data, error } = await createSupabaseBrowserClient().rpc("save_board_snapshot", {
    p_board_id: id,
    p_expected_revision: expectedRevision,
    p_document: validateBoardDocument(document),
    p_description: null,
  });
  if (error) throw new Error("Cloud save failed. Your latest edits are still saved on this device.");
  const result = data as { ok?: boolean; reason?: string; revision?: number } | null;
  if (!result?.ok) {
    if (result?.reason === "conflict") throw new Error("Another session saved a newer version. Your device copy is safe; reload the cloud board to merge changes.");
    if (result?.reason === "read_only") throw new Error("You have view access to this cloud board. Changes remain on this device.");
    throw new Error("Cloud save was rejected. Your latest edits are still saved on this device.");
  }
  return Number(result.revision);
}
