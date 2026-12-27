"use client";

import { useReducer, useRef, useState } from "react";
import { EditorConflict } from "@/components/admin/editor-conflict";
import { useToast } from "@/components/toast";
import { readSettingResult } from "@/lib/admin-client";
import { editorConflicts, mergeEditorValues } from "@/lib/admin-edit";
import {
  createSaveableSettingState,
  isSaveableSettingDirty,
  reduceSaveableSettingState,
} from "@/lib/admin-settings";

type Settings = Record<string, string | boolean>;

export function useSettingEditor<T extends Settings>({
  initial, commit, endpoint, method, operation,
}: {
  initial: T;
  commit: (current: T) => void;
  endpoint: string;
  method: "POST" | "PUT";
  operation: string;
}) {
  const [state, dispatch] = useReducer(reduceSaveableSettingState<T>, initial, createSaveableSettingState);
  const [conflict, setConflict] = useState<{ mine: T; latest: T } | null>(null);
  const pending = useRef(false);
  const { toast, error, dismiss } = useToast();

  function merge(saved: T, draft: T) {
    setConflict(null);
    commit(saved);
    dispatch({ type: "merge", saved, draft });
    const dirty = Object.keys(saved).some(key => saved[key] !== draft[key]);
    toast(dirty ? "已合并修改，请核对后再保存。" : "已同步其他页面保存的版本。", "info", operation);
  }

  async function save(next: T, body: object = next) {
    if (pending.current || conflict) return false;
    pending.current = true;
    dismiss(operation);
    dispatch({ type: "save-start" });
    try {
      const response = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...body, expected: state.saved }),
      });
      const { saved, current } = await readSettingResult(response, next);
      if (!saved) {
        if (editorConflicts(state.saved, next, current).length) {
          dispatch({ type: "save-error", message: "其他页面已修改这些设置，请核对后再保存。" });
          setConflict({ mine: next, latest: current });
        } else {
          // Even disjoint edits can be related (e.g. a video and its cover).
          // Present the merged draft for review instead of publishing it for the user.
          merge(current, mergeEditorValues(state.saved, next, current, new Set()));
        }
        return false;
      }
      dispatch({ type: "save-success", value: current });
      commit(current);
      return true;
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "保存失败，请重试。";
      dispatch({ type: "save-error", message });
      error(message, operation);
      return false;
    } finally {
      pending.current = false;
    }
  }

  const review = conflict ? (
    <EditorConflict
      base={state.saved}
      mine={conflict.mine}
      latest={conflict.latest}
      onApply={value => merge(conflict.latest, value)}
      onCancel={() => setConflict(null)}
    />
  ) : null;

  return { state, dispatch, dirty: isSaveableSettingDirty(state), save, review };
}
