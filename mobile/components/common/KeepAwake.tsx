import { useKeepAwake } from 'expo-keep-awake';

/** Keeps the phone from going dark for as long as this is rendered. */
export default function KeepAwake() {
  useKeepAwake();
  return null;
}
