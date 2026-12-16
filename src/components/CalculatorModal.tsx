import React, { useEffect, useRef, useState } from 'react';
import { GripHorizontal, X } from 'lucide-react';

interface CalculatorModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type Operator = '+' | '-' | '*' | '/' | null;

export const CalculatorModal: React.FC<CalculatorModalProps> = ({
  isOpen,
  onClose,
}) => {
  const [display, setDisplay] = useState('0');
  const [storedValue, setStoredValue] = useState<number | null>(null);
  const [operator, setOperator] = useState<Operator>(null);
  const [waitingForOperand, setWaitingForOperand] = useState(false);
  const [memoryValue, setMemoryValue] = useState<number>(0);

  const [pos, setPos] = useState(() => ({
    x: typeof window !== 'undefined' ? Math.max(24, window.innerWidth - 290) : 960,
    y: 74,
  }));
  const dragRef = useRef<{
    dragging: boolean;
    offsetX: number;
    offsetY: number;
  }>({ dragging: false, offsetX: 0, offsetY: 0 });

  useEffect(() => {
    if (!isOpen) return;

    const handleMouseMove = (e: MouseEvent) => {
      if (!dragRef.current.dragging) return;
      const nextX = Math.max(
        12,
        Math.min(window.innerWidth - 260, e.clientX - dragRef.current.offsetX)
      );
      const nextY = Math.max(
        12,
        Math.min(window.innerHeight - 360, e.clientY - dragRef.current.offsetY)
      );
      setPos({ x: nextX, y: nextY });
    };

    const handleMouseUp = () => {
      dragRef.current.dragging = false;
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const formatNum = (val: number): string => {
    if (Number.isNaN(val) || !Number.isFinite(val)) return 'Error';
    return String(Number(val.toPrecision(10)));
  };

  const inputDigit = (digit: string) => {
    if (waitingForOperand || display === 'Error') {
      setDisplay(digit);
      setWaitingForOperand(false);
      return;
    }
    setDisplay(display === '0' ? digit : display.length < 14 ? display + digit : display);
  };

  const inputDecimal = () => {
    if (waitingForOperand || display === 'Error') {
      setDisplay('0.');
      setWaitingForOperand(false);
      return;
    }
    if (!display.includes('.')) {
      setDisplay(display + '.');
    }
  };

  const clearAll = () => {
    setDisplay('0');
    setStoredValue(null);
    setOperator(null);
    setWaitingForOperand(false);
  };

  const toggleSign = () => {
    const val = parseFloat(display);
    if (Number.isNaN(val) || val === 0) return;
    setDisplay(formatNum(-val));
  };

  const applySqrt = () => {
    const val = parseFloat(display);
    if (Number.isNaN(val) || val < 0) {
      setDisplay('Error');
      setWaitingForOperand(true);
      return;
    }
    setDisplay(formatNum(Math.sqrt(val)));
    setWaitingForOperand(true);
  };

  const applyReciprocal = () => {
    const val = parseFloat(display);
    if (Number.isNaN(val) || val === 0) {
      setDisplay('Error');
      setWaitingForOperand(true);
      return;
    }
    setDisplay(formatNum(1 / val));
    setWaitingForOperand(true);
  };

  const memoryAdd = () => {
    const val = parseFloat(display);
    if (!Number.isNaN(val)) {
      setMemoryValue((m) => m + val);
      setWaitingForOperand(true);
    }
  };

  const memoryRecall = () => {
    setDisplay(formatNum(memoryValue));
    setWaitingForOperand(true);
  };

  const memoryClear = () => {
    setMemoryValue(0);
  };

  const compute = (a: number, b: number, op: Operator): number => {
    switch (op) {
      case '+':
        return a + b;
      case '-':
        return a - b;
      case '*':
        return a * b;
      case '/':
        return b === 0 ? NaN : a / b;
      default:
        return b;
    }
  };

  const performOperation = (nextOp: Operator) => {
    const inputVal = parseFloat(display);
    if (Number.isNaN(inputVal)) return;
    if (storedValue === null) {
      setStoredValue(inputVal);
    } else if (operator && !waitingForOperand) {
      const result = compute(storedValue, inputVal, operator);
      if (Number.isNaN(result) || !Number.isFinite(result)) {
        setDisplay('Error');
        setStoredValue(null);
        setOperator(null);
        setWaitingForOperand(true);
        return;
      }
      setDisplay(formatNum(result));
      setStoredValue(result);
    }
    setWaitingForOperand(true);
    setOperator(nextOp);
  };

  const handleEquals = () => {
    if (operator === null || storedValue === null) return;
    const inputVal = parseFloat(display);
    const result = compute(storedValue, inputVal, operator);
    setDisplay(formatNum(result));
    setStoredValue(null);
    setOperator(null);
    setWaitingForOperand(true);
  };

  const startDrag = (e: React.MouseEvent) => {
    dragRef.current = {
      dragging: true,
      offsetX: e.clientX - pos.x,
      offsetY: e.clientY - pos.y,
    };
  };

  const opSymbol = (op: Operator) => {
    if (op === '*') return '×';
    if (op === '/') return '÷';
    return op ?? '';
  };

  // Authentic USMLE calculator button styles
  const memBtnClass =
    'h-8 rounded-[2px] border border-[#8da4bd] dark:border-slate-600 bg-[#b6cbe0] hover:bg-[#a5bed7] dark:bg-slate-700 dark:hover:bg-slate-600 text-[#143a5e] dark:text-slate-100 font-mono text-xs font-bold transition-colors cursor-pointer';
  const numBtnClass =
    'h-9 rounded-[2px] border border-[#9aaab9] dark:border-slate-600 bg-[#e6eaee] hover:bg-[#d8dfe6] dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-900 dark:text-white font-mono text-sm font-semibold transition-colors cursor-pointer';
  const fnBtnClass =
    'h-9 rounded-[2px] border border-[#8da4bd] dark:border-slate-600 bg-[#c9d8e8] hover:bg-[#b8cce0] dark:bg-slate-700 dark:hover:bg-slate-600 text-[#143a5e] dark:text-slate-100 font-mono text-xs font-bold transition-colors cursor-pointer';
  const opBtnClass = (active: boolean) =>
    `h-9 rounded-[2px] border font-mono text-sm font-bold transition-colors cursor-pointer ${
      active
        ? 'border-[#1c4872] bg-[#1c4872] text-white'
        : 'border-[#7d97b5] dark:border-slate-500 bg-[#9fb8d4] hover:bg-[#8daac9] dark:bg-[#1e3d5f] dark:hover:bg-[#284f7a] text-[#002840] dark:text-white'
    }`;
  const goldBtnClass =
    'h-9 rounded-[2px] border border-[#b58b1a] bg-[#f2ca52] hover:bg-[#e7bb3a] text-slate-950 font-mono text-sm font-bold transition-colors cursor-pointer';

  return (
    <div
      role="dialog"
      aria-label="Calculator"
      style={{ left: `${pos.x}px`, top: `${pos.y}px` }}
      className="fixed z-40 w-[252px] rounded-[3px] border-2 border-[#1c4872] dark:border-sky-500 bg-[#dce6f2] dark:bg-[#131f30] shadow-2xl overflow-hidden select-none"
    >
      {/* Drag Handle Header */}
      <div
        onMouseDown={startDrag}
        className="px-2.5 py-1.5 bg-[#1c4872] dark:bg-[#082c45] text-white flex items-center justify-between cursor-move"
      >
        <div className="flex items-center gap-1.5 text-xs font-semibold">
          <GripHorizontal className="w-3.5 h-3.5 opacity-75" aria-hidden="true" />
          <span>Calculator</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Calculator"
          className="w-5 h-5 flex items-center justify-center rounded-[2px] bg-white/15 hover:bg-white/25 transition-colors cursor-pointer"
        >
          <X className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Display + USMLE Keypad */}
      <div className="p-2.5 space-y-2.5">
        <div className="px-2.5 py-1.5 rounded-[2px] border border-[#7c94ad] dark:border-slate-600 bg-white dark:bg-slate-950 text-right">
          <div className="h-3.5 flex items-center justify-between text-[10px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
            <span className="font-bold text-[#1c4872] dark:text-sky-400">
              {memoryValue !== 0 ? 'M' : ''}
            </span>
            <span className="truncate">
              {storedValue !== null ? `${storedValue} ${opSymbol(operator)}` : ''}
            </span>
          </div>
          <div
            data-testid="calculator-display"
            className="text-xl font-mono font-bold text-slate-900 dark:text-white tabular-nums truncate"
          >
            {display}
          </div>
        </div>

        {/* Row 1: Memory + Gold Clear */}
        <div className="grid grid-cols-4 gap-1.5">
          <button type="button" onClick={memoryAdd} className={memBtnClass}>
            M+
          </button>
          <button type="button" onClick={memoryRecall} className={memBtnClass}>
            MR
          </button>
          <button type="button" onClick={memoryClear} className={memBtnClass}>
            MC
          </button>
          <button
            type="button"
            onClick={clearAll}
            className="h-8 rounded-[2px] border border-[#b58b1a] bg-[#f2ca52] hover:bg-[#e7bb3a] text-slate-950 font-mono text-xs font-bold transition-colors cursor-pointer"
          >
            C
          </button>
        </div>

        {/* Main 4x5 Grid */}
        <div className="grid grid-cols-4 gap-1.5">
          <button type="button" onClick={toggleSign} className={fnBtnClass} aria-label="Toggle sign">
            ±
          </button>
          <button type="button" onClick={applySqrt} className={fnBtnClass} aria-label="Square root">
            √
          </button>
          <button type="button" onClick={applyReciprocal} className={fnBtnClass} aria-label="Reciprocal">
            1/x
          </button>
          <button
            type="button"
            onClick={() => performOperation('/')}
            className={opBtnClass(operator === '/')}
            aria-label="Divide"
          >
            ÷
          </button>

          {['7', '8', '9'].map((d) => (
            <button key={d} type="button" onClick={() => inputDigit(d)} className={numBtnClass}>
              {d}
            </button>
          ))}
          <button
            type="button"
            onClick={() => performOperation('*')}
            className={opBtnClass(operator === '*')}
            aria-label="Multiply"
          >
            ×
          </button>

          {['4', '5', '6'].map((d) => (
            <button key={d} type="button" onClick={() => inputDigit(d)} className={numBtnClass}>
              {d}
            </button>
          ))}
          <button
            type="button"
            onClick={() => performOperation('-')}
            className={opBtnClass(operator === '-')}
            aria-label="Subtract"
          >
            −
          </button>

          {['1', '2', '3'].map((d) => (
            <button key={d} type="button" onClick={() => inputDigit(d)} className={numBtnClass}>
              {d}
            </button>
          ))}
          <button
            type="button"
            onClick={() => performOperation('+')}
            className={opBtnClass(operator === '+')}
            aria-label="Add"
          >
            +
          </button>

          <button
            type="button"
            onClick={() => inputDigit('0')}
            className={`${numBtnClass} col-span-2`}
          >
            0
          </button>
          <button type="button" onClick={inputDecimal} className={numBtnClass}>
            .
          </button>
          <button
            type="button"
            onClick={handleEquals}
            aria-label="Equals"
            className={goldBtnClass}
          >
            =
          </button>
        </div>
      </div>
    </div>
  );
};
