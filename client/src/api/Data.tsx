import { ConfigProvider } from '@civet/core';
import { ConfigProvider as EventConfigProvider } from '@civet/events';
import type { ReactNode } from 'react';
import { getAPIURL } from './api';
import ParanalProvider from './ParanalProvider';
import ParanalReceiver from './ParanalReceiver';

let sourceController: AbortController | undefined;
const allocateEventSource = () => {
  sourceController?.abort();
  sourceController = new AbortController();
  const eventSource = new EventSource(new URL(`v1/events`, getAPIURL()));
  eventSource.addEventListener(
    'error',
    () => {
      console.warn('connecting to the event stream: unexpected error');

      // TODO: auto reconnect after timeout
    },
    { signal: sourceController.signal },
  );
  sourceController.signal.addEventListener('abort', () => {
    eventSource.close();
  });
  return eventSource;
};

const dataProvider = new ParanalProvider(getAPIURL());
const eventReceiver = new ParanalReceiver(allocateEventSource());

function isWindowActive() {
  return (
    document.visibilityState !== 'hidden' && (window.navigator?.onLine ?? true)
  );
}
if (!isWindowActive()) sourceController?.abort();
function windowStateChanged() {
  if (!isWindowActive()) {
    sourceController?.abort();
    return;
  }
  eventReceiver.setEventSource(allocateEventSource());
  dataProvider.notify(undefined);
}
document.addEventListener('visibilitychange', windowStateChanged);
window.addEventListener('online', windowStateChanged);
window.addEventListener('offline', windowStateChanged);
window.addEventListener('beforeunload', () => {
  sourceController?.abort();
});

export default function Data({ children }: { children: ReactNode }) {
  return (
    <ConfigProvider dataProvider={dataProvider}>
      <EventConfigProvider eventReceiver={eventReceiver}>
        {children}
      </EventConfigProvider>
    </ConfigProvider>
  );
}
