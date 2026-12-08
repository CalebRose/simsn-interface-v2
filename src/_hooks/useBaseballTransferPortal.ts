import { useCallback, useEffect, useState } from "react";
import { BaseballService } from "../_services/baseballService";
import {
  TransferPortalCommitment,
  TransferPortalPoolResponse,
} from "../models/baseball/baseballTransferPortalModels";

export interface BaseballTransferPortal {
  /** The window, the program's points this week, and everyone in the portal. */
  pool: TransferPortalPoolResponse | null;
  /** Who has signed, newest first. */
  commitments: TransferPortalCommitment[];
  loading: boolean;
  error: string | null;
  reload: () => void;
}

/**
 * The college transfer portal as one program sees it. Pass a null org to
 * wait. Players who have already signed are included, marked by status.
 */
export const useBaseballTransferPortal = (
  orgId: number | null,
): BaseballTransferPortal => {
  const [pool, setPool] = useState<TransferPortalPoolResponse | null>(null);
  const [commitments, setCommitments] = useState<TransferPortalCommitment[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!orgId) return;
    let current = true;
    setLoading(true);
    Promise.all([
      BaseballService.GetTransferPortalPool({
        viewing_org_id: orgId,
        include_closed: true,
      }),
      BaseballService.GetTransferPortalCommitments(),
    ])
      .then(([poolAnswer, commitmentsAnswer]) => {
        if (!current) return;
        setPool(poolAnswer);
        setCommitments(commitmentsAnswer);
        setError(null);
      })
      .catch((cause: unknown) => {
        console.error(`Baseball transfer portal: load for org ${orgId} failed`, cause);
        if (current) {
          setError("The transfer portal could not be loaded. Try again shortly.");
        }
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, [orgId, reloadKey]);

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);
  return { pool, commitments, loading, error, reload };
};
