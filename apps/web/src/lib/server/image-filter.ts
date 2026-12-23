import sharp from 'sharp';
import { UserError } from './nagi.ts';

async function loadFilter() {
	const tf = await import('@tensorflow/tfjs');
	await import('@tensorflow/tfjs-backend-wasm');
	await tf.setBackend('wasm');
	const { load } = await import('nsfwjs');
	return { tf, model: await load('MobileNetV2') };
}

let filter: ReturnType<typeof loadFilter> | undefined;

export async function checkImage(data: Buffer) {
	const photo = sharp(data);
	const { pages = 1 } = await photo.metadata();
	const frames = new Set([0, Math.floor(pages / 2), pages - 1]);
	for (const page of frames) {
		const rgb = await sharp(data, { page })
			.rotate()
			.resize(224, 224, { fit: 'fill' })
			.toColourspace('srgb')
			.removeAlpha()
			.raw()
			.toBuffer();
		filter ??= loadFilter().catch((error) => {
			filter = undefined;
			throw error;
		});
		const { tf, model } = await filter;
		const input = tf.tensor3d(new Uint8Array(rgb), [224, 224, 3], 'int32');
		try {
			const scores = await model.classify(input);
			const explicit = scores
				.filter((s) => s.className === 'Porn' || s.className === 'Hentai')
				.reduce((sum, s) => sum + s.probability, 0);
			if (explicit >= 0.85)
				throw new UserError(
					'This photo may contain explicit content. Choose another photo or contact support if this seems wrong.'
				);
		} finally {
			input.dispose();
		}
	}
}
