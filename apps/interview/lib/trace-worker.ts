// Runs inside the same disposable Worker as grading. Keep captured values detached and bounded.
export const traceWorker = String.raw`
function traceRecorder() {
  const steps = [];
  let limited = false;
  function preview(value, seen = new Set(), depth = 0) {
    if (typeof value === 'string') return JSON.stringify(value.slice(0, 100));
    if (typeof value === 'function') return '[함수]';
    if (value === null || typeof value !== 'object') return String(value).slice(0,100);
    if (seen.has(value)) return '↻';
    if (depth >= 3) return '…';
    seen.add(value);
    const items = [];
    const read = item => preview(item, seen, depth + 1);
    function property(key) {
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor) return '<빈 칸>';
      return 'value' in descriptor ? read(descriptor.value) : '[접근자]';
    }
    let left='{',right='}';
    if (Array.isArray(value)) {
      left='[';right=']';
      for(let i=0;i<Math.min(value.length,6);i++) items.push(property(i));
      if(value.length>6) items.push('…');
    } else if(value instanceof Map || value instanceof Set) {
      const map=value instanceof Map;
      left=map?'Map {':'Set {';
      const entries=map?Map.prototype.entries.call(value):Set.prototype.values.call(value);
      for(const item of entries){
        if(items.length===6){items.push('…');break;}
        items.push(map?read(item[0])+' → '+read(item[1]):read(item));
      }
    } else if(Object.getPrototypeOf(value)===Object.prototype || Object.getPrototypeOf(value)===null) {
      for (const key in value) {
        if (!Object.hasOwn(value,key)) continue;
        if (items.length >= 6) {items.push('…');break;}
        items.push(key.slice(0,40)+': '+property(key));
      }
    } else {
      seen.delete(value);
      return '[내부 상태 생략]';
    }
    seen.delete(value);
    const output=left+items.join(', ')+right;
    return output.length>240 ? output.slice(0,239)+'…' : output;
  }
  function describe(value) {
    try {return preview(value);} catch {return '[표시 불가]';}
  }
  function record(line, kind, reads, value) {
    if (steps.length >= 199) {limited = true;return value;}
    const fields = [];
    for (const [name,read] of reads) {
      try {fields.push(name.slice(0,40)+' = '+describe(read()));} catch {}
    }
    if (arguments.length > 3) fields.unshift(kind+' → '+describe(value));
    const why = kind === '조건' ? (value?'참으로 평가됐어요.':'거짓으로 평가됐어요.') :
      kind === '선언' ? '선언을 마친 뒤 읽을 수 있는 변수예요.' :
      kind === '함수 진입' ? '인자를 매개변수에 연결했어요.' :
      kind === '반복' ? '반복 본문을 시작해요.' :
      kind.includes('반환') ? '반환 표현식을 한 번 평가한 값이에요.' :
      kind === 'console.log' ? '콘솔로 전달한 값이에요.' : '이 시점에 관찰한 값이에요.';
    steps.push({line,action:kind,state:fields.join('\n').slice(0,1000)||'표시할 지역 값 없음',why});
    return value;
  }
  let rejected;
  self.onunhandledrejection = event => {
    event.preventDefault();
    rejected = event.reason ?? new Error('처리되지 않은 Promise 거부');
  };
  console.log = (...values) => { record(0,'console.log',[],values); };
  return {record, async settle(){await new Promise(resolve => setTimeout(resolve,16)); if(rejected!==undefined) throw rejected;}, finish() {
    if(limited) steps.push({line:0,action:'기록 제한',state:'앞 199단계',why:'더 짧은 입력으로 실행해 보세요.'});
    return steps;
  }};
}
`;
