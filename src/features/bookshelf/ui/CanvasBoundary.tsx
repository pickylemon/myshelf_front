import { Component, type PropsWithChildren } from 'react';
import styles from './Bookshelf.module.css';

export function CanvasFallback() {
  return (
    <div className={styles.canvasFallback} data-renderer="unavailable">
      <strong>책 목록에서 계속 둘러보세요.</strong>
      <p>이 환경에서는 입체 책장을 표시할 수 없습니다.<br />아래 목록에서도 표지와 정보를 확인할 수 있어요.</p>
    </div>
  );
}

export class CanvasBoundary extends Component<PropsWithChildren<{ onUnavailable?: () => void }>, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onUnavailable?.(); }
  render() { return this.state.failed ? <CanvasFallback /> : this.props.children; }
}
