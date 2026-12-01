"use client";

type SerialPortLike = {
  open: (opts: { baudRate: number }) => Promise<void>;
  close: () => Promise<void>;
  writable: WritableStream<Uint8Array> | null;
};

type NavigatorSerialLike = Navigator & {
  serial?: {
    requestPort: () => Promise<SerialPortLike>;
  };
};

type BluetoothCharLike = {
  properties: { write?: boolean; writeWithoutResponse?: boolean };
  writeValue: (val: BufferSource) => Promise<void>;
  writeValueWithoutResponse?: (val: BufferSource) => Promise<void>;
};

type BluetoothServiceLike = {
  getCharacteristics: () => Promise<BluetoothCharLike[]>;
};

type BluetoothDeviceLike = {
  gatt?: {
    connect: () => Promise<{
      getPrimaryServices: () => Promise<BluetoothServiceLike[]>;
      disconnect: () => void;
    }>;
  };
};

type NavigatorBluetoothLike = Navigator & {
  bluetooth?: {
    requestDevice: (opts: {
      acceptAllDevices: boolean;
      optionalServices?: string[];
    }) => Promise<BluetoothDeviceLike>;
  };
};

export function isWebSerialSupported(): boolean {
  return (
    typeof navigator !== "undefined" &&
    Boolean((navigator as NavigatorSerialLike).serial)
  );
}

export function isWebBluetoothSupported(): boolean {
  return (
    typeof navigator !== "undefined" &&
    Boolean((navigator as NavigatorBluetoothLike).bluetooth)
  );
}

/**
 * Mencetak ESC/POS langsung ke Iware C58XS via USB atau Bluetooth Classic SPP (COM/TTY Port) di Chrome/Edge.
 */
export async function printViaWebSerial(
  bytes: Uint8Array,
  baudRate = 9600,
): Promise<void> {
  const nav = navigator as NavigatorSerialLike;
  if (!nav.serial) {
    throw new Error(
      "Browser ini belum mendukung Web Serial API. Gunakan Chrome/Edge desktop atau tombol Cetak Standar.",
    );
  }

  const port = await nav.serial.requestPort();
  await port.open({ baudRate });
  const writer = port.writable?.getWriter();
  if (!writer) {
    await port.close().catch(() => undefined);
    throw new Error("Port serial printer tidak memiliki stream tulis aktif.");
  }

  try {
    await writer.write(bytes);
  } finally {
    writer.releaseLock();
    await port.close().catch(() => undefined);
  }
}

/**
 * Mencetak ESC/POS ke printer BLE GATT (chunk 100 byte per paket).
 */
export async function printViaWebBluetooth(bytes: Uint8Array): Promise<void> {
  const nav = navigator as NavigatorBluetoothLike;
  if (!nav.bluetooth) {
    throw new Error(
      "Browser ini belum mendukung Web Bluetooth API. Gunakan Chrome/Edge atau mode Serial/Cetak Standar.",
    );
  }

  const device = await nav.bluetooth.requestDevice({
    acceptAllDevices: true,
    optionalServices: [
      "000018f0-0000-1000-8000-00805f9b34fb",
      "e7810a71-73ae-499d-8c15-faa9aef0c3f2",
      "49535343-fe7d-4ae5-8fa9-9fafd205e455",
    ],
  });

  const server = await device.gatt?.connect();
  if (!server) {
    throw new Error("Gagal terhubung ke layanan GATT Bluetooth printer.");
  }

  try {
    const services = await server.getPrimaryServices();
    let targetChar: BluetoothCharLike | null = null;
    for (const svc of services) {
      const chars = await svc.getCharacteristics();
      const found = chars.find(
        (c) => c.properties.writeWithoutResponse || c.properties.write,
      );
      if (found) {
        targetChar = found;
        break;
      }
    }

    if (!targetChar) {
      throw new Error(
        "Characteristic tulis BLE tidak ditemukan. Jika Iware C58XS memakai Bluetooth Classic (SPP), gunakan tombol Cetak USB/BT Serial.",
      );
    }

    const CHUNK = 100;
    for (let offset = 0; offset < bytes.length; offset += CHUNK) {
      const slice = bytes.slice(offset, offset + CHUNK);
      if (
        targetChar.properties.writeWithoutResponse &&
        targetChar.writeValueWithoutResponse
      ) {
        await targetChar.writeValueWithoutResponse(slice);
      } else {
        await targetChar.writeValue(slice);
      }
    }
  } finally {
    server.disconnect();
  }
}
