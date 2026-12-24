import { replacedText, type Progress } from '@/lib/progress';
import {
  dismissIncoming,
  reopenLogin,
  resolveConflict,
  synchronize,
  type ProgressSnapshot,
} from '@/lib/progress-store';

/** Both records differ, so the learner picks one after seeing what each choice replaces. */
function ConflictChoice({
  local,
  server,
  unreadableLocal,
  openRecords,
}: {
  local: Progress;
  server: Progress;
  unreadableLocal: boolean;
  openRecords: () => void;
}) {
  return (
    <section className="mb-6 rounded-2xl border bg-card p-5">
      <h2 className="font-bold">어떤 기록으로 이어갈까요?</h2>
      <p className="mt-2 text-sm leading-6">
        {unreadableLocal
          ? '이 기기의 초안을 읽지 못해 서버 기록을 덮어쓸 수 없어요. 서버 기록으로 이어가 주세요.'
          : '먼저 기록 탭에서 이 기기의 초안을 백업해 주세요. 서버 기록을 사용하면 이 기기의 초안이 교체됩니다.'}
      </p>
      {!unreadableLocal && (
        <dl className="mt-4 grid gap-2 text-sm leading-6">
          {[
            ['서버 기록을 쓰면 이 기기에서 바뀌거나 사라져요', replacedText(server, local)],
            ['이 기기 기록을 쓰면 서버에서 바뀌거나 사라져요', replacedText(local, server)],
          ].map(([label, text]) => (
            <div key={label}>
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="font-semibold">{text || '풀이·실험·메모는 그대로예요'}</dd>
            </div>
          ))}
        </dl>
      )}
      <details className="my-4 text-xs">
        <summary className="cursor-pointer py-3">서버 기록 전체 보기</summary>
        <pre className="max-h-64 overflow-auto whitespace-pre-wrap">{JSON.stringify(server, null, 2)}</pre>
      </details>
      <div className="flex flex-wrap gap-3">
        {!unreadableLocal && (
          <button className="min-h-11 text-primary underline" onClick={openRecords}>
            이 기기 초안 백업
          </button>
        )}
        <button
          className="min-h-11 text-primary underline"
          onClick={() => {
            if (window.confirm('이 기기의 초안을 서버 기록으로 교체할까요? 필요한 초안은 먼저 백업해 주세요.'))
              resolveConflict(false);
          }}
        >
          서버 기록 사용
        </button>
        {!unreadableLocal && (
          <button
            className="min-h-11 text-primary underline"
            onClick={() => {
              if (window.confirm('모든 기기에서 사용할 서버 기록을 이 기기의 초안으로 교체할까요?'))
                resolveConflict(true);
            }}
          >
            이 기기 기록으로 교체
          </button>
        )}
      </div>
    </section>
  );
}

export function ProgressSyncPanel({
  snapshot: { progress, ready, status, expired, conflict, unreadableLocal, checkedAt, incoming },
  openRecords,
}: {
  snapshot: ProgressSnapshot;
  openRecords: () => void;
}) {
  return (
    <>
      <div className="mb-5 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
        <span aria-label="동기화 상태">
          {
            {
              loading: '서버 기록 불러오는 중',
              saved: '서버 저장 완료',
              saving: '서버에 저장 중…',
              offline: expired ? '로그인 필요' : ready ? '연결 대기 · 기기 초안 보관' : '기록 불러오기 실패',
              conflict: '기록 선택 필요',
            }[status]
          }
        </span>
        {checkedAt !== null && status !== 'loading' && (
          <span>
            마지막 서버 확인{' '}
            <time dateTime={new Date(checkedAt).toISOString()}>
              {new Date(checkedAt).toLocaleString('ko-KR', {
                month: 'numeric',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              })}
            </time>
          </span>
        )}
        <button
          className="min-h-11 text-primary underline"
          onClick={expired ? reopenLogin : () => void synchronize()}
          disabled={status === 'saving' || !!conflict}
        >
          {expired ? '다시 로그인' : status === 'offline' && !ready ? '기록 다시 불러오기' : '지금 동기화'}
        </button>
      </div>
      {/* The live region stays mounted so an arrival is announced; only its content comes and goes. */}
      <div aria-live="polite">
        {incoming && (
          <div
            role="group"
            aria-label="가져온 기록"
            className="mb-5 flex flex-wrap items-center gap-x-3 rounded-xl border bg-card px-4 py-1 text-xs leading-6"
          >
            <p>
              {incoming.first ? '서버에 저장된 기록을 불러왔어요' : '다른 기기·터미널·탭에서 바뀐 기록을 가져왔어요'} ·{' '}
              {incoming.text}
            </p>
            <button className="min-h-11 text-primary underline" onClick={dismissIncoming}>
              확인
            </button>
          </div>
        )}
      </div>
      {conflict && (
        <ConflictChoice
          local={progress}
          server={conflict.progress}
          unreadableLocal={unreadableLocal}
          openRecords={openRecords}
        />
      )}
    </>
  );
}
