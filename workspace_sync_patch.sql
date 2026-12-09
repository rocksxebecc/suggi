-- ================================================================
-- ZENSPACE — Workspace Cloud Sync SQL Patch
-- Run this in your Supabase SQL Editor (Dashboard → SQL Editor)
-- Stores Subjects, Tasks, Goals, Focus, Finance, Budgets, Categories,
-- Note metadata, Private folder settings, and Sugii Math history in Supabase.
-- ================================================================

CREATE TABLE IF NOT EXISTS public.user_workspace (
  user_id      UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  data         JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at   TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.user_workspace ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view their own workspace" ON public.user_workspace;
CREATE POLICY "Users can view their own workspace"
  ON public.user_workspace FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert their own workspace" ON public.user_workspace;
CREATE POLICY "Users can insert their own workspace"
  ON public.user_workspace FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update their own workspace" ON public.user_workspace;
CREATE POLICY "Users can update their own workspace"
  ON public.user_workspace FOR UPDATE
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete their own workspace" ON public.user_workspace;
CREATE POLICY "Users can delete their own workspace"
  ON public.user_workspace FOR DELETE
  USING (auth.uid() = user_id);

-- Atomic top-level JSONB merge so concurrent tabs / Sugii iframe never overwrite each other
CREATE OR REPLACE FUNCTION public.merge_user_workspace(p_patch JSONB)
RETURNS void AS $$
DECLARE
  uid UUID := auth.uid();
  merged JSONB;
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  INSERT INTO public.user_workspace (user_id, data, updated_at)
  VALUES (uid, COALESCE(p_patch, '{}'::jsonb), NOW())
  ON CONFLICT (user_id) DO UPDATE
  SET data = COALESCE(public.user_workspace.data, '{}'::jsonb) || COALESCE(p_patch, '{}'::jsonb),
      updated_at = NOW();
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION public.merge_user_workspace(JSONB) TO authenticated;
