@tool
extends Node2D
# 最上层扫描线

const Shared := preload("res://shared.gd")

func _draw() -> void:
	var c := Color(0, 0, 0, 0.16)
	for y in range(0, int(Shared.VH), 2):
		draw_rect(Rect2(0, y, Shared.VW, 1), c)
