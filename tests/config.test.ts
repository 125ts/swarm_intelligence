import { describe, it, expect } from 'bun:test';
import { parseCliArgs } from '../src/config.ts';

describe('parseCliArgs', () => {
  it('解析产品描述', () => {
    const args = parseCliArgs(['构建一个待办应用']);
    expect(args.productDescription).toBe('构建一个待办应用');
  });

  it('解析多个词的产品描述', () => {
    const args = parseCliArgs(['构建', '一个', '待办应用']);
    expect(args.productDescription).toBe('构建 一个 待办应用');
  });

  it('解析 --max-rounds', () => {
    const args = parseCliArgs(['--max-rounds', '3', '产品描述']);
    expect(args.maxRounds).toBe(3);
    expect(args.productDescription).toBe('产品描述');
  });

  it('解析 --enable-learning', () => {
    const args = parseCliArgs(['--enable-learning', '描述']);
    expect(args.enableLearning).toBe(true);
  });

  it('解析 --output-dir', () => {
    const args = parseCliArgs(['--output-dir', '/tmp/test', '描述']);
    expect(args.outputDir).toBe('/tmp/test');
  });

  it('空参数返回空描述', () => {
    const args = parseCliArgs([]);
    expect(args.productDescription).toBe('');
  });
});
