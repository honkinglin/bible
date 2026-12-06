import React, { useEffect, useState } from 'react';
import { CheckCircle2, Download, MonitorDown } from 'lucide-react';
import { downloadForOffline, offlineBookCount, offlineSupported, useInstall } from '../lib/pwa';

const TOTAL_BOOKS = 66;

/** 阅读设置里的「离线与安装」：下载全本经文、安装到桌面 */
export const OfflineSettings: React.FC<{ isZh: boolean; isDark: boolean; label: string }> = ({ isZh, isDark, label }) => {
  const { state: installState, install } = useInstall();
  const supported = offlineSupported();
  const [saved, setSaved] = useState<number | null>(null);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (supported) offlineBookCount().then(setSaved);
  }, [supported]);

  if (!supported && installState !== 'prompt' && installState !== 'ios') return null;

  const download = async () => {
    setFailed(false);
    try {
      await downloadForOffline((done, total) => setProgress({ done, total }));
      setSaved(await offlineBookCount());
    } catch {
      setFailed(true);
    } finally {
      setProgress(null);
    }
  };

  const button = `w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-sm border transition-colors ${
    isDark ? 'border-neutral-700 hover:bg-neutral-800' : 'border-stone-300 bg-white hover:bg-stone-50'
  }`;

  return (
    <div>
      <div className={label}>{isZh ? '离线阅读' : 'Offline'}</div>
      <div className="space-y-2">
        {supported &&
          (progress ? (
            <div className="space-y-1.5">
              <div className={`h-1.5 rounded-full overflow-hidden ${isDark ? 'bg-neutral-800' : 'bg-stone-200'}`}>
                <div className="h-full bg-sacred-600 transition-all" style={{ width: `${(progress.done / progress.total) * 100}%` }} />
              </div>
              <p className="text-xs opacity-60">
                {isZh ? `正在下载… ${progress.done} / ${progress.total}` : `Downloading… ${progress.done} / ${progress.total}`}
              </p>
            </div>
          ) : saved === TOTAL_BOOKS ? (
            <p className="flex items-start gap-1.5 text-xs leading-relaxed opacity-75">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
              {isZh ? '全本经文和现有解经已保存在这台设备上，没网也能读。' : 'The whole Bible and current notes are saved on this device.'}
            </p>
          ) : (
            <>
              <button className={button} onClick={download}>
                <Download className="w-4 h-4 text-sacred-600" />
                {isZh ? '下载全本经文（约 5 MB）' : 'Save the whole Bible (about 5 MB)'}
              </button>
              <p className="text-[11px] leading-relaxed opacity-55">
                {failed
                  ? isZh
                    ? '下载中断了，请连上网后再试。'
                    : 'The download stopped. Try again when you are online.'
                  : isZh
                    ? '读过的章节会自动保存；下载后整本圣经没网也能读。'
                    : 'Chapters you read are saved automatically. Download to read everything offline.'}
              </p>
            </>
          ))}

        {installState === 'prompt' && (
          <button className={button} onClick={install}>
            <MonitorDown className="w-4 h-4 text-sacred-600" />
            {isZh ? '安装到桌面' : 'Install app'}
          </button>
        )}
        {installState === 'ios' && (
          <p className="text-[11px] leading-relaxed opacity-55">
            {isZh ? '想像 App 一样使用：在 Safari 里点「分享」→「添加到主屏幕」。' : 'To use it like an app: in Safari, tap Share → Add to Home Screen.'}
          </p>
        )}
      </div>
    </div>
  );
};
