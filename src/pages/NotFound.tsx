import { Home } from "lucide-react";
import { useNavigate } from "react-router-dom";

import { EmptyState } from "../components/EmptyState";

export function NotFoundPage() {
  const navigate = useNavigate();
  return (
    <div className="card" style={{ marginTop: 30 }}>
      <EmptyState
        icon={<Home size={22} />}
        title="404 · 这个页面不存在"
        description="链接可能已经失效。回到学习台，继续今天的学习。"
        action={
          <button type="button" className="btn primary sm" onClick={() => navigate("/")}>
            回到学习台
          </button>
        }
      />
    </div>
  );
}

export default NotFoundPage;
